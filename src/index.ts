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
			'zone; call get_account to learn it and the current time. Creating or cancelling a booking emails ' +
			'the customer, so confirm the details with the user first.',
	},
);

registerTools(server, new BuchenAppClient(process.env.BUCHEN_APP_API_KEY?.trim() || undefined));

await server.connect(new StdioServerTransport());
