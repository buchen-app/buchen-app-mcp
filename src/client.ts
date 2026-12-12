export const BASE_URL = 'https://buchen.app/api/v1';
export const VERSION = '0.1.0';

export type Query = Record<string, string | number | undefined>;

/** Error with the message from the buchen.app API, ready to show to the assistant. */
export class BuchenAppError extends Error {
	constructor(
		message: string,
		readonly status: number,
		readonly code?: string,
	) {
		super(message);
	}
}

export class BuchenAppClient {
	constructor(private readonly apiKey: string | undefined) {}

	async request(method: 'GET' | 'POST', path: string, query?: Query, body?: unknown): Promise<unknown> {
		if (!this.apiKey) {
			throw new BuchenAppError(
				'No API key set. Create a key in the buchen.app portal (Einstellungen > Verbindungen > API) ' +
					'and set it as the environment variable BUCHEN_APP_API_KEY.',
				401,
				'missing_api_key',
			);
		}

		const url = new URL(BASE_URL + path);
		for (const [name, value] of Object.entries(query ?? {})) {
			if (value !== undefined && value !== '') {
				url.searchParams.set(name, String(value));
			}
		}

		const response = await fetch(url, {
			method,
			headers: {
				Authorization: `Bearer ${this.apiKey}`,
				Accept: 'application/json',
				'User-Agent': `buchen-app-mcp/${VERSION}`,
				...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
			},
			body: body === undefined ? undefined : JSON.stringify(body),
		});

		const text = await response.text();
		let data: unknown = undefined;
		if (text !== '') {
			try {
				data = JSON.parse(text);
			} catch {
				data = text;
			}
		}

		if (!response.ok) {
			const error = (data as { error?: { code?: string; message?: string } } | undefined)?.error;
			const message = error?.message ?? `buchen.app answered with HTTP ${response.status}.`;
			throw new BuchenAppError(message, response.status, error?.code);
		}

		return data;
	}
}
