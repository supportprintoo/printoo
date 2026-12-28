# Printoo local print agent

The web browser cannot control a computer printer. This local service bridges the owner dashboard to the operating system printer.

## Start it

From the repository root:

```bash
PRINTOO_PRINT_AGENT_TOKEN="choose-a-long-random-token" npm run print-agent
```

Keep the terminal open while printing. On first print, paste the token into the dashboard prompt. Printoo remembers it in that browser on that computer.

On macOS and Linux, the agent submits jobs to the default CUPS printer with copies, colour mode, duplex, paper size, orientation and page ranges. Configure the default printer in the operating system first. The command `lpstat -d` shows the current default printer.

On Windows, the agent uses the system Print verb. Windows printer-driver-specific duplex and colour control requires a signed native Windows print integration and is not exposed consistently by the generic Print verb.

The agent binds only to `127.0.0.1`, checks an origin allowlist and requires the local token. It deletes its temporary document after the OS accepts the print job. Physical printer completion is still reported by the printer queue, not by the browser.
