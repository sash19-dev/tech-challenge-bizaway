import { Controller, Get } from "@nestjs/common";
import { InjectConnection } from "@nestjs/mongoose";
import { Connection, ConnectionStates } from "mongoose";

@Controller("health")
export class HealthController {
  constructor(@InjectConnection() private connection: Connection) {}

  @Get()
  check() {
    const dbStatus =
      this.connection.readyState === ConnectionStates.connected
        ? "connected"
        : "disconnected";
    const isHealthy = this.connection.readyState === ConnectionStates.connected;

    return {
      status: isHealthy ? "healthy" : "unhealthy",
      timestamp: new Date().toISOString(),
      database: {
        status: dbStatus,
        readyState: this.connection.readyState,
      },
    };
  }
}
