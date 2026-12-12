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
				'Checks the API key and returns the business: name, booking link and time zone. ' +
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
				'and a "next" cursor; pass it as "after" to read the next page.',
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
				'Lists customers of the business. With "email" it finds one customer by email address. ' +
				'Returns a "next" cursor for further pages.',
			inputSchema: {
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
}
