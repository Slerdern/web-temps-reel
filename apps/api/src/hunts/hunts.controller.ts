import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards
} from "@nestjs/common";
import { findShinySchema } from "@shiny/shared";
import { AuthenticatedRequest, SessionUser } from "../auth/auth.types";
import { CurrentUser } from "../auth/current-user.decorator";
import { SessionGuard } from "../auth/session.guard";
import { HuntsService } from "./hunts.service";

const LONG_POLL_TIMEOUT_MS = 20_000;
const LONG_POLL_INTERVAL_MS = 1_000;

@Controller("hunts")
@UseGuards(SessionGuard)
export class HuntsController {
  constructor(private readonly hunts: HuntsService) {}

  @Post()
  async recordFind(@CurrentUser() user: SessionUser, @Body() body: unknown) {
    const parsed = findShinySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join(" "));
    }
    const notification = await this.hunts.recordFind(user, parsed.data);
    return { notification };
  }

  @Get("updates")
  async updates(
    @Query("after") rawCursor: string | undefined,
    @Req() request: AuthenticatedRequest
  ) {
    const cursorValue = rawCursor ?? "0";
    if (!/^\d+$/.test(cursorValue) || Number(cursorValue) > Number.MAX_SAFE_INTEGER) {
      throw new BadRequestException("Curseur de notification invalide.");
    }

    let cursor = BigInt(cursorValue);
    const initial = cursor === 0n;
    const deadline = Date.now() + LONG_POLL_TIMEOUT_MS;
    while (true) {
      const notifications = await this.hunts.findUpdates(cursor, initial);
      if (notifications.length > 0) return { notifications };
      if (request.destroyed || Date.now() >= deadline) return { notifications: [] };
      await delay(LONG_POLL_INTERVAL_MS);
    }
  }
}

function delay(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
