# buchen.app MCP server

Connect your AI assistant to [buchen.app](https://buchen.app), the online booking system for small service
businesses. With this [Model Context Protocol](https://modelcontextprotocol.io) server, assistants like Claude,
ChatGPT, Cursor or VS Code can read your bookings, create and cancel appointments and look up customers.

Ask things like:

- "Which appointments do I have tomorrow?"
- "Book Ms. Müller for a haircut with Anna on Friday at 10 am."
- "Cancel the booking of Mr. Schulz and tell him we are closed."
- "What changed in my bookings today?"

## Requirements

- A business on [buchen.app](https://buchen.app) with the Pro plan.
- An API key: in buchen.app open **Einstellungen (Settings) > Verbindungen > API** and create a key. It starts
  with `ba_` and is shown only once. Enable **Darf schreiben** (write access) if the assistant should create or
  cancel bookings or create customers. Reading works with every key.
- Node.js 20 or later.

## Setup

The server runs locally over stdio and reads the key from the environment variable `BUCHEN_APP_API_KEY`.

### Claude Desktop, Cursor and other clients with a JSON config

```json
{
  "mcpServers": {
    "buchen-app": {
      "command": "npx",
      "args": ["-y", "buchen-app-mcp"],
      "env": {
        "BUCHEN_APP_API_KEY": "ba_your_key"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add buchen-app -e BUCHEN_APP_API_KEY=ba_your_key -- npx -y buchen-app-mcp
```

### VS Code

```json
{
  "servers": {
    "buchen-app": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "buchen-app-mcp"],
      "env": { "BUCHEN_APP_API_KEY": "ba_your_key" }
    }
  }
}
```

## Tools

| Tool | What it does |
|---|---|
| `get_account` | Checks the key, returns business name, booking link, time zone and the current time |
| `list_services` | Services with id, duration and price |
| `list_staff` | Staff members with id |
| `list_bookings` | Bookings filtered by status and start time, with paging |
| `get_booking` | One booking with service, staff member, customer and price |
| `create_booking` | Creates a confirmed booking, the customer gets the confirmation email |
| `cancel_booking` | Cancels a booking, the customer gets the cancellation email |
| `find_customers` | Lists customers or finds one by email |
| `upsert_customer` | Creates a customer or updates name and phone |
| `list_events` | Recent booking events: created, confirmed, cancelled, rescheduled and more |

Times without a time zone are read in the time zone of the business. A booking for a time that is already taken
fails with a clear error, buchen.app never double-books a slot.

## Troubleshooting

The assistant sees the error code and message of the API. The common ones:

| Code | Meaning | What to do |
|---|---|---|
| `missing_api_key` | `BUCHEN_APP_API_KEY` is not set | Add the key to the `env` block of your client config and restart the client |
| `invalid_key` | Key wrong or revoked | Create a new key in the portal |
| `pro_required` | The API is part of the Pro plan | Switch the business to Pro |
| `write_not_allowed` | The key is read-only | Create a key with **Darf schreiben** |
| `slot_taken` | The time slot is already taken | Ask the assistant for another time |
| `rate_limited` | More than 120 requests per minute | Wait a minute and try again |

## Privacy and security

- The key is sent only to `https://buchen.app/api/v1`, in the `Authorization` header.
- The API never returns answers to booking questions or uploaded files.
- Each key can be revoked in the portal at any time.

Full API reference: [buchen.app API documentation](https://buchen.app/integrationen/api/en).

## Kurz auf Deutsch

Mit diesem MCP-Server greift Ihr KI-Assistent auf Ihr Konto bei [buchen.app](https://buchen.app) zu. Er liest
Termine, legt Buchungen an, sagt sie ab und findet Kunden. Sie brauchen den Tarif Pro und einen API-Schlüssel aus dem
Portal unter Einstellungen, Verbindungen, API. Zum Anlegen und Absagen von Buchungen braucht der Schlüssel das Recht
„Darf schreiben“. Die API-Dokumentation steht unter [buchen.app/integrationen/api](https://buchen.app/integrationen/api).

## Links

- [buchen.app](https://buchen.app) - online booking for small service businesses
- [n8n node for buchen.app](https://github.com/buchen-app/n8n-nodes-buchen-app)

## License

[MIT](LICENSE.md)
