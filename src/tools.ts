import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { BuchenAppClient, BuchenAppError } from './client.js';

const EVENT_TYPES = [
	'booking.created',
	'booking.confirmed',
	'booking.declined',
	'booking.expired',
	'booking.cancelled',
	'booking.rescheduled',
	'booking.no_show',
	'booking.completed',
] as const;

const DATE_HINT =
	'ISO 8601 date or date-time. Without a time zone it is read in the business time zone (see get_account).';

function ok(data: unknown): CallToolResult {
	return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

function fail(error: unknown): CallToolResult {
	const message =
		error instanceof BuchenAppError
			? `buchen.app error${error.code ? ` (${error.code})` : ''}: ${error.message}`
			: `Request failed: ${error instanceof Error ? error.message : String(error)}`;
	return { content: [{ type: 'text', text: message }], isError: true };
}

async function run(call: () => Promise<unknown>): Promise<CallToolResult> {
	try {
		return ok(await call());
	} catch (error) {
		return fail(error);
	}
}

const readOnly = { readOnlyHint: true, openWorldHint: true } as const;

export function registerTools(server: McpServer, client: BuchenAppClient): void {
	server.registerTool(
		'get_account',
		{
			title: 'Get account',
			description:
				'Checks the API key and returns the business: name, booking link, time zone and opening hours. ' +
				'Opening hours are shown on the booking page; bookable times come from staff working hours ' +
				'(get_schedule, get_availability). ' +
				'Also returns the current time, so relative dates like "tomorrow" can be resolved. ' +
				'Call this first when the time zone or the date matters.',
			annotations: readOnly,
		},
		async () =>
			run(async () => ({
				...((await client.request('GET', '/me')) as object),
				now_utc: new Date().toISOString(),
			})),
	);

	server.registerTool(
		'list_services',
		{
			title: 'List services',
			description:
				'Lists the services of the business with id, name, duration and price in cents. ' +
				'Use the id as service_id in create_booking.',
			annotations: readOnly,
		},
		async () => run(() => client.request('GET', '/services')),
	);

	server.registerTool(
		'list_staff',
		{
			title: 'List staff members',
			description:
				'Lists the staff members of the business with id and name. ' +
				'Use the id as staff_id in create_booking.',
			annotations: readOnly,
		},
		async () => run(() => client.request('GET', '/staff')),
	);

	server.registerTool(
		'list_bookings',
		{
			title: 'List bookings',
			description:
				'Lists bookings, optionally filtered by status and start time. Returns at most "limit" bookings ' +
				'and a "next" cursor; pass it as "after" to read the next page. With "customer_id" (from ' +
				'find_customers) it returns the booking history of one customer.',
			inputSchema: {
				status: z
					.string()
					.optional()
					.describe('Filter by status, for example confirmed, pending, cancelled_by_customer, cancelled_by_tenant.'),
				starts_from: z.string().optional().describe(`Only bookings starting at or after this time. ${DATE_HINT}`),
				starts_before: z.string().optional().describe(`Only bookings starting before this time. ${DATE_HINT}`),
				updated_since: z.string().optional().describe(`Only bookings changed since this time. ${DATE_HINT}`),
				after: z.string().optional().describe('Cursor from "next" of the previous page.'),
				limit: z.number().int().min(1).max(100).optional().describe('Page size, 1 to 100, default 50.'),
				customer_id: z
					.string()
					.optional()
					.describe('Only bookings of this customer, the id (ULID) from find_customers.'),
			},
			annotations: readOnly,
		},
		async (args) => run(() => client.request('GET', '/bookings', args)),
	);

	server.registerTool(
		'get_booking',
		{
			title: 'Get booking',
			description: 'Returns one booking with service, staff member, customer, status and price.',
			inputSchema: {
				booking_id: z.string().min(1).describe('The booking id (ULID), for example 01M9NSBCDWDHJ09CEJ92C8B6AJ.'),
			},
			annotations: readOnly,
		},
		async ({ booking_id }) => run(() => client.request('GET', `/bookings/${encodeURIComponent(booking_id)}`)),
	);

	server.registerTool(
		'create_booking',
		{
			title: 'Create booking',
			description:
				'Creates a confirmed booking. The customer receives the confirmation email from buchen.app, so ' +
				'confirm the details with the user before calling this. If the time is already taken, the API ' +
				'answers with an error and nothing is booked. staff_id is required when more than one staff member ' +
				'offers the service.',
			inputSchema: {
				service_id: z.number().int().describe('Service id from list_services.'),
				staff_id: z.number().int().optional().describe('Staff member id from list_staff.'),
				starts_at: z.string().describe(`Start of the appointment. ${DATE_HINT}`),
				customer_name: z.string().min(1).describe('Full name of the customer.'),
				customer_email: z.string().email().describe('Email of the customer, the confirmation goes there.'),
				customer_phone: z.string().optional().describe('Phone number of the customer.'),
				note: z.string().optional().describe('Note for the business.'),
			},
			annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
		},
		async (args) =>
			run(() =>
				client.request('POST', '/bookings', undefined, {
					service_id: args.service_id,
					staff_id: args.staff_id,
					starts_at: args.starts_at,
					note: args.note,
					customer: { name: args.customer_name, email: args.customer_email, phone: args.customer_phone },
				}),
			),
	);

	server.registerTool(
		'cancel_booking',
		{
			title: 'Cancel booking',
			description:
				'Cancels a booking on behalf of the business. The customer receives the cancellation email. ' +
				'This cannot be undone, so confirm with the user first.',
			inputSchema: {
				booking_id: z.string().min(1).describe('The booking id (ULID).'),
				reason: z.string().optional().describe('Reason, shown to the customer.'),
			},
			annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
		},
		async ({ booking_id, reason }) =>
			run(() =>
				client.request('POST', `/bookings/${encodeURIComponent(booking_id)}/cancel`, undefined, {
					reason,
				}),
			),
	);

	server.registerTool(
		'find_customers',
		{
			title: 'Find customers',
			description:
				'Finds customers of the business. With "search" it looks for a part of the name, email or ' +
				'phone number (at least 3 characters) and returns at most 10 matches; "more_matches" means the ' +
				'search should be more specific. With "email" it finds one customer by exact email address. ' +
				'Without both it lists all customers with a "next" cursor for further pages.',
			inputSchema: {
				search: z
					.string()
					.min(3)
					.max(100)
					.optional()
					.describe('Part of the name, email or phone number, at least 3 characters.'),
				email: z.string().optional().describe('Exact email address to search for.'),
				updated_since: z.string().optional().describe(`Only customers changed since this time. ${DATE_HINT}`),
				after: z.string().optional().describe('Cursor from "next" of the previous page.'),
				limit: z.number().int().min(1).max(100).optional().describe('Page size, 1 to 100, default 50.'),
			},
			annotations: readOnly,
		},
		async (args) => run(() => client.request('GET', '/customers', args)),
	);

	server.registerTool(
		'upsert_customer',
		{
			title: 'Create or update customer',
			description:
				'Creates a customer, or updates name and phone if a customer with this email already exists. ' +
				'Sends no email.',
			inputSchema: {
				name: z.string().min(1).describe('Full name.'),
				email: z.string().email().describe('Email address, used to find an existing customer.'),
				phone: z.string().optional().describe('Phone number.'),
			},
			annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
		},
		async (args) => run(() => client.request('POST', '/customers', undefined, args)),
	);

	server.registerTool(
		'list_events',
		{
			title: 'List booking events',
			description:
				'Lists recent booking events such as new, cancelled or rescheduled bookings, newest first. ' +
				'Useful for questions like "what changed today".',
			inputSchema: {
				type: z.enum(EVENT_TYPES).optional().describe('Only events of this type.'),
				limit: z.number().int().min(1).max(100).optional().describe('Number of events, 1 to 100, default 50.'),
			},
			annotations: readOnly,
		},
		async (args) => run(() => client.request('GET', '/events', args)),
	);

	server.registerTool(
		'get_availability',
		{
			title: 'Get free times',
			description:
				'Lists the free start times of one service, as customers see them on the booking page: ' +
				'with lead time, booking horizon, breaks and existing bookings. Without staff_id each time names the ' +
				'first free staff member. At most 31 days per call; if "next_from" is set, call again from that date. ' +
				'Pass a time and its staff_id to create_booking. create_booking can also book times outside this list.',
			inputSchema: {
				service_id: z.number().int().describe('Service id from list_services.'),
				staff_id: z.number().int().optional().describe('Only times of this staff member, id from list_staff.'),
				from: z.string().optional().describe('First day, YYYY-MM-DD in the business time zone. Default today.'),
				to: z
					.string()
					.optional()
					.describe('Last day, YYYY-MM-DD. Default from plus 6 days, at most 31 days in total.'),
			},
			annotations: readOnly,
		},
		async (args) => run(() => client.request('GET', '/availability', args)),
	);

	server.registerTool(
		'get_schedule',
		{
			title: 'Get working hours and time off',
			description:
				'Returns the weekly working hours of the active staff members, their time off in a date range ' +
				'(without a reason) and the days the business is closed. Useful for questions like "who works on ' +
				'Friday" or "is Anna on holiday next week". At most 92 days per call.',
			inputSchema: {
				staff_id: z.number().int().optional().describe('Only this staff member, id from list_staff.'),
				from: z.string().optional().describe('First day, YYYY-MM-DD in the business time zone. Default today.'),
				to: z
					.string()
					.optional()
					.describe('Last day, YYYY-MM-DD. Default from plus 13 days, at most 92 days in total.'),
			},
			annotations: readOnly,
		},
		async (args) => run(() => client.request('GET', '/schedule', args)),
	);

	server.registerTool(
		'get_stats',
		{
			title: 'Get statistics',
			description:
				'Returns the same numbers as the statistics page in the portal: appointments, cancellations, ' +
				'no-shows, revenue in cents, new and returning customers, top services, busy weekdays and hours, ' +
				'booking sources. Counted by appointment start. Revenue includes upcoming booked appointments. ' +
				'No figures per staff member.',
			inputSchema: {
				period: z
					.enum(['this_month', 'last_month', 'last_90_days', 'this_year'])
					.optional()
					.describe('Time range, default this_month.'),
			},
			annotations: readOnly,
		},
		async (args) => run(() => client.request('GET', '/stats', args)),
	);

	server.registerTool(
		'reschedule_booking',
		{
			title: 'Reschedule booking',
			description:
				'Moves a booking to a new time, optionally to another staff member. Works like the portal: ' +
				'also outside working hours, but never double-booked. The customer receives an email with the new time, ' +
				'so confirm with the user first. Courses and group sessions cannot be moved.',
			inputSchema: {
				booking_id: z.string().min(1).describe('The booking id (ULID).'),
				starts_at: z.string().min(1).describe(`New start. ${DATE_HINT}`),
				staff_id: z
					.number()
					.int()
					.optional()
					.describe('Optional. Another staff member who offers the service. Omit to keep the current one.'),
			},
			annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
		},
		async ({ booking_id, starts_at, staff_id }) =>
			run(() =>
				client.request('POST', `/bookings/${encodeURIComponent(booking_id)}/reschedule`, undefined, {
					starts_at,
					staff_id,
				}),
			),
	);

	server.registerTool(
		'decide_request',
		{
			title: 'Confirm or decline request',
			description:
				'Confirms or declines an open booking request (status requested). The customer receives an email ' +
				"either way, so confirm with the user first. Not possible while the customer's online payment is pending.",
			inputSchema: {
				booking_id: z.string().min(1).describe('The booking id (ULID) of the request.'),
				decision: z.enum(['confirm', 'decline']).describe('confirm or decline.'),
				message: z.string().max(500).optional().describe('Optional message, stored in the booking log.'),
			},
			annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
		},
		async ({ booking_id, decision, message }) =>
			run(() =>
				client.request('POST', `/bookings/${encodeURIComponent(booking_id)}/${decision}`, undefined, {
					message,
				}),
			),
	);

	server.registerTool(
		'mark_no_show',
		{
			title: 'Mark as no-show',
			description:
				'Marks a booking as no-show after it has started. Only for confirmed or completed bookings. ' +
				'No email goes to the customer. It cannot be undone here, so confirm with the user first.',
			inputSchema: {
				booking_id: z.string().min(1).describe('The booking id (ULID).'),
			},
			annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
		},
		async ({ booking_id }) =>
			run(() => client.request('POST', `/bookings/${encodeURIComponent(booking_id)}/no-show`, undefined, {})),
	);

	server.registerTool(
		'add_booking_note',
		{
			title: 'Add internal note',
			description:
				'Appends a paragraph to the internal note of a booking. The customer never sees it. ' +
				'Existing note text is kept and cannot be read, changed or deleted with this tool.',
			inputSchema: {
				booking_id: z.string().min(1).describe('The booking id (ULID).'),
				text: z.string().min(1).max(1000).describe('Text to append, at most 1000 characters.'),
			},
			annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
		},
		async ({ booking_id, text }) =>
			run(() => client.request('POST', `/bookings/${encodeURIComponent(booking_id)}/note`, undefined, { text })),
	);

	server.registerTool(
		'add_time_off',
		{
			title: 'Add time off',
			description:
				'Blocks time for a staff member, like vacation or an appointment elsewhere. No reason is stored. ' +
				'New bookings are not possible in that time. Existing bookings stay; the response counts them so you can tell the user. ' +
				'Removing time off is only possible in the portal.',
			inputSchema: {
				staff_id: z.number().int().describe('The staff id from list_staff.'),
				starts_at: z.string().min(1).describe(`Start. ${DATE_HINT} A date alone means the start of that day.`),
				ends_at: z
					.string()
					.min(1)
					.describe(`End. ${DATE_HINT} A date alone means the end of that day. At most 92 days after the start.`),
			},
			annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
		},
		async ({ staff_id, starts_at, ends_at }) =>
			run(() =>
				client.request('POST', `/staff/${staff_id}/time-off`, undefined, {
					starts_at,
					ends_at,
				}),
			),
	);
}
