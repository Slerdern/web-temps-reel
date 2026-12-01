import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { compare, hash } from "bcryptjs";
import { LoginInput, RegisterInput } from "@shiny/shared";
import { PrismaService } from "../prisma/prisma.service";
import { JwtPayload, SessionUser } from "./auth.types";

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService
  ) {}

  async register(input: RegisterInput): Promise<{ user: SessionUser; token: string }> {
    const passwordHash = await hash(input.password, 12);
    try {
      const user = await this.prisma.user.create({
        data: { username: input.username, passwordHash },
        select: { id: true, username: true }
      });
      return { user, token: await this.createToken(user) };
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException("Ce nom de dresseur est déjà utilisé.");
      }
      throw error;
    }
  }

  async login(input: LoginInput): Promise<{ user: SessionUser; token: string }> {
    const user = await this.prisma.user.findUnique({
      where: { username: input.username }
    });
    const valid = user ? await compare(input.password, user.passwordHash) : false;
    if (!user || !valid) {
      throw new UnauthorizedException("Nom de dresseur ou mot de passe incorrect.");
    }
    const sessionUser = { id: user.id, username: user.username };
    return { user: sessionUser, token: await this.createToken(sessionUser) };
  }

  async getUser(id: string): Promise<SessionUser> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true }
    });
    if (!user) throw new UnauthorizedException("Compte introuvable.");
    return user;
  }

  async verifyToken(token: string): Promise<SessionUser> {
    const payload = await this.jwt.verifyAsync<JwtPayload>(token);
    return this.getUser(payload.sub);
  }

  private createToken(user: SessionUser) {
    return this.jwt.signAsync({ sub: user.id, username: user.username });
  }
}

function isUniqueConstraintError(error: unknown): error is { code: string } {
  return typeof error === "object" && error !== null && "code" in error &&
    (error as { code?: unknown }).code === "P2002";
}
