import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { mapMcpError, SwiggyIntegrationError } from './errors.js';

export interface McpToolInputSchema {
  type?: string;
  properties?: Record<string, unknown>;
  required?: string[];
  [key: string]: unknown;
}

export interface McpToolDefinition {
  name: string;
  description?: string;
  inputSchema?: McpToolInputSchema;
}

export interface McpToolCallResult {
  toolName: string;
  isError: boolean;
  rawContent: Array<{ type: string; text?: string; [key: string]: unknown }>;
  parsedData: unknown;
  textSummary: string;
}

export type TransportFactory = (endpointUrl: URL, accessToken: string) => Transport;

function defaultTransportFactory(endpointUrl: URL, accessToken: string): Transport {
  return new StreamableHTTPClientTransport(endpointUrl, {
    requestInit: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export interface SwiggyMcpClientOptions {
  endpointUrl?: string;
  accessToken: string;
  clientName?: string;
  clientVersion?: string;
  transportFactory?: TransportFactory;
}

/**
 * Dedicated MCP client for Swiggy's official Food MCP server (https://mcp.swiggy.com/food)
 * using @modelcontextprotocol/sdk and Streamable HTTP transport.
 */
export class SwiggyMcpClient {
  private readonly endpointUrl: URL;
  private readonly accessToken: string;
  private readonly clientName: string;
  private readonly clientVersion: string;
  private readonly transportFactory: TransportFactory;

  private client: Client | null = null;
  private transport: Transport | null = null;
  private connected = false;
  private discoveredTools: McpToolDefinition[] | null = null;

  constructor(options: SwiggyMcpClientOptions) {
    this.endpointUrl = new URL(options.endpointUrl ?? env.SWIGGY_MCP_FOOD_URL);
    this.accessToken = options.accessToken;
    this.clientName = options.clientName ?? 'swiggy-smartmatch-backend';
    this.clientVersion = options.clientVersion ?? '1.0.0';
    this.transportFactory = options.transportFactory ?? defaultTransportFactory;
  }

  isConnected(): boolean {
    return this.connected && this.client !== null;
  }

  /**
   * Establishes a Streamable HTTP MCP session with Swiggy's Food MCP server.
   */
  async connect(): Promise<void> {
    if (this.connected && this.client) {
      return;
    }

    const client = new Client(
      { name: this.clientName, version: this.clientVersion },
      { capabilities: {} }
    );
    const transport = this.transportFactory(this.endpointUrl, this.accessToken);

    try {
      await client.connect(transport);
      this.client = client;
      this.transport = transport;
      this.connected = true;
    } catch (err) {
      this.connected = false;
      this.client = null;
      this.transport = null;
      try {
        await transport.close();
      } catch {
        // Ignore cleanup failure
      }
      throw mapMcpError(err, 'Connecting to Swiggy Food MCP');
    }
  }

  /**
   * Gracefully closes the MCP transport and resets connection state.
   */
  async close(): Promise<void> {
    this.connected = false;
    this.discoveredTools = null;

    if (this.client) {
      try {
        await this.client.close();
      } catch (err) {
        logger.debug({ err }, 'Error closing Swiggy MCP client');
      }
      this.client = null;
    }

    if (this.transport) {
      try {
        await this.transport.close();
      } catch {
        // Ignore
      }
      this.transport = null;
    }
  }

  /**
   * Discovers available tools via MCP `tools/list` without hardcoding tool names.
   */
  async listTools(forceRefresh = false): Promise<McpToolDefinition[]> {
    if (!this.isConnected()) {
      await this.connect();
    }

    if (this.discoveredTools && !forceRefresh) {
      return this.discoveredTools;
    }

    try {
      const response = await this.client!.listTools();
      this.discoveredTools = (response.tools ?? []).map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema as McpToolInputSchema | undefined,
      }));
      return this.discoveredTools;
    } catch (err) {
      throw mapMcpError(err, 'Discovering Swiggy MCP tools (tools/list)');
    }
  }

  /**
   * Executes a discovered MCP tool via `tools/call`.
   * Validates that the tool exists in `tools/list` and checks required schema keys if present.
   */
  async callTool(
    toolName: string,
    args: Record<string, unknown> = {}
  ): Promise<McpToolCallResult> {
    if (!this.isConnected()) {
      await this.connect();
    }

    const tools = await this.listTools();
    let toolDef = tools.find((t) => t.name === toolName);
    if (!toolDef) {
      const refreshed = await this.listTools(true);
      toolDef = refreshed.find((t) => t.name === toolName);
    }

    if (!toolDef) {
      throw new SwiggyIntegrationError(
        `Swiggy MCP tool "${toolName}" is not exposed by the connected server.`,
        501,
        'SWIGGY_TOOL_NOT_FOUND',
        { details: { availableTools: tools.map((t) => t.name) } }
      );
    }

    const requiredFields = toolDef.inputSchema?.required ?? [];
    const missingFields = requiredFields.filter(
      (field) => args[field] === undefined || args[field] === null
    );
    if (missingFields.length > 0) {
      throw new SwiggyIntegrationError(
        `Missing required arguments for "${toolName}": ${missingFields.join(', ')}`,
        400,
        'SWIGGY_INVALID_ARGUMENTS',
        { details: { missingFields } }
      );
    }

    try {
      const result = await this.client!.callTool({
        name: toolName,
        arguments: args,
      });

      const content = Array.isArray(result.content)
        ? (result.content as Array<{ type: string; text?: string; [key: string]: unknown }>)
        : [];
      const textParts = content
        .filter((c) => c.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text as string);
      const textSummary = textParts.join('\n').trim();

      let parsedData: unknown = result.structuredContent ?? null;
      if (parsedData === null && textSummary) {
        try {
          parsedData = JSON.parse(textSummary);
        } catch {
          parsedData = textSummary;
        }
      }

      if (result.isError) {
        throw mapMcpError(
          new Error(textSummary || `Tool "${toolName}" returned an error`),
          `Swiggy MCP tool "${toolName}"`
        );
      }

      return {
        toolName,
        isError: false,
        rawContent: content,
        parsedData,
        textSummary,
      };
    } catch (err) {
      throw mapMcpError(err, `Executing Swiggy MCP tool "${toolName}"`);
    }
  }
}
