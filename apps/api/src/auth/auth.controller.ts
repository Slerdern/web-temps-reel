import {
  Body,
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  Post,
  Res,
  UseGuards
} from "@nestjs/common";
import { loginSchema, registerSchema } from "@shiny/shared";
import { Response } from "express";
import { ZodError } from "zod";
import { AuthService } from "./auth.service";
import { CurrentUser } from "./current-user.decorator";
import { SessionUser } from "./auth.types";
import { SESSION_COOKIE, SessionGuard } from "./session.guard";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("register")
  async register(@Body() body: unknown, @Res({ passthrough: true }) response: Response) {
    const input = parseBody(registerSchema, body);
    const session = await this.auth.register(input);
    setSessionCookie(response, session.token);
    return { user: session.user };
  }

  @Post("login")
  @HttpCode(200)
  async login(@Body() body: unknown, @Res({ passthrough: true }) response: Response) {
    const input = parseBody(loginSchema, body);
    const session = await this.auth.login(input);
    setSessionCookie(response, session.token);
    return { user: session.user };
  }

  @Post("logout")
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie(SESSION_COOKIE, cookieOptions());
  }

  @Get("me")
  @UseGuards(SessionGuard)
  me(@CurrentUser() user: SessionUser) {
    return { user };
  }

  @Get("health")
  health() {
    return { status: "ok" };
  }
}

function parseBody<T>(schema: { parse: (value: unknown) => T }, body: unknown): T {
  try {
    return schema.parse(body);
  } catch (error) {
    if (error instanceof ZodError) {
      const message = error.issues.map((issue) => issue.message).join(" ");
      throw new BadRequestException(message);
    }
    throw error;
  }
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/"
  };
}

function setSessionCookie(response: Response, token: string) {
  response.cookie(SESSION_COOKIE, token, {
    ...cookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}
