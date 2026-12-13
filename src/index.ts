#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { BuchenAppClient, VERSION } from './client.js';
import { registerTools } from './tools.js';

const server = new McpServer(
	{ name: 'buchen-app', title: 'buchen.app', version: VERSION, websiteUrl: 'https://buchen.app' },
	{
		instructions:
			'Tools for one business on buchen.app, an online booking system. Times come in the business time ' +
			'zone; call get_account to learn it and the current time. Ids of services and staff members come ' +
			'from list_services and list_staff, customer ids from find_customers. Use get_availability to find ' +
			'free times before booking; create_booking can also book other times. Creating, rescheduling, ' +
			'cancelling and deciding on requests email the customer, and cancelling or marking a no-show cannot ' +
			'be undone, so confirm the details with the user first. When add_time_off reports existing ' +
			'bookings, tell the user.',
	},
);

registerTools(server, new BuchenAppClient(process.env.BUCHEN_APP_API_KEY?.trim() || undefined));

await server.connect(new StdioServerTransport());
