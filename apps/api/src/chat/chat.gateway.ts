import { Logger, UnauthorizedException } from "@nestjs/common";
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException
} from "@nestjs/websockets";
import { JwtService } from "@nestjs/jwt";
import { Server, Socket } from "socket.io";
import { parse as parseCookie } from "cookie";
import {
  chatHistoryRequestSchema,
  chatJoinSchema,
  chatMessageSchema,
  ROOM_LIST
} from "@shiny/shared";
import { PrismaService } from "../prisma/prisma.service";
import { SESSION_COOKIE } from "../auth/session.guard";
import { JwtPayload, SessionUser } from "../auth/auth.types";
import { AuthService } from "../auth/auth.service";
import { getAllowedOrigins } from "../cors";

type AuthenticatedSocket = Socket & { data: { user?: SessionUser } };

@WebSocketGateway({
  cors: {
    origin: getAllowedOrigins(),
    credentials: true
  }
})
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly auth: AuthService,
    private readonly prisma: PrismaService
  ) {}

  async handleConnection(client: AuthenticatedSocket) {
    const cookieHeader = client.handshake.headers.cookie;
    const token = cookieHeader ? parseCookie(cookieHeader)[SESSION_COOKIE] : undefined;
    if (!token) {
      client.disconnect(true);
      return;
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      client.disconnect(true);
      return;
    }
    try {
      client.data.user = await this.auth.getUser(payload.sub);
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        this.logger.warn("Chat socket disconnected because its account no longer exists.");
      } else {
        this.logger.error(
          "Could not authenticate chat socket.",
          error instanceof Error ? error.stack : undefined
        );
      }
      client.disconnect(true);
      return;
    }
    this.logger.debug(`Dresseur connecté au chat : ${client.data.user.username}`);
  }

  @SubscribeMessage("chat:join")
  async joinRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: unknown
  ) {
    const parsed = chatJoinSchema.safeParse(body);
    if (!parsed.success) throw new WsException("Salon invalide.");

    const { roomId } = parsed.data;
    await client.join(roomId);
    const records = await this.prisma.chatMessage.findMany({
      where: { roomId },
      orderBy: { id: "desc" },
      take: 100
    });
    client.emit("chat:history", {
      roomId,
      hasMore: records.length === 100,
      messages: records.reverse().map((record) => ({
        id: record.id.toString(),
        roomId: record.roomId,
        author: record.author,
        content: record.content,
        createdAt: record.createdAt.toISOString()
      }))
    });
    return { ok: true, room: ROOM_LIST.find((room) => room.id === roomId) };
  }

  @SubscribeMessage("chat:history:older")
  async loadOlderMessages(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: unknown
  ) {
    const parsed = chatHistoryRequestSchema.safeParse(body);
    if (!parsed.success || !client.rooms.has(parsed.data.roomId)) {
      throw new WsException("Historique indisponible.");
    }

    const { roomId, beforeId } = parsed.data;
    const records = await this.prisma.chatMessage.findMany({
      where: { roomId, id: { lt: BigInt(beforeId) } },
      orderBy: { id: "desc" },
      take: 100
    });
    client.emit("chat:history:older", {
      roomId,
      hasMore: records.length === 100,
      messages: records.reverse().map((record) => ({
        id: record.id.toString(),
        roomId: record.roomId,
        author: record.author,
        content: record.content,
        createdAt: record.createdAt.toISOString()
      }))
    });
    return { ok: true };
  }

  @SubscribeMessage("chat:message")
  async sendMessage(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() body: unknown
  ) {
    const user = client.data.user;
    if (!user) throw new WsException("Connexion requise.");
    const parsed = chatMessageSchema.safeParse(body);
    if (!parsed.success) throw new WsException("Message invalide.");

    const { roomId, content } = parsed.data;
    const message = await this.prisma.chatMessage.create({
      data: { roomId, content, authorId: user.id, author: user.username }
    });
    const result = {
      id: message.id.toString(),
      roomId: message.roomId,
      author: message.author,
      content: message.content,
      createdAt: message.createdAt.toISOString()
    };
    this.server.to(roomId).emit("chat:message", result);
    return { ok: true, message: result };
  }
}
