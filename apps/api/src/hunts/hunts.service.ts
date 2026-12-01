import { Injectable } from "@nestjs/common";
import { FindShinyInput, ShinyNotification } from "@shiny/shared";
import { PrismaService } from "../prisma/prisma.service";
import { SessionUser } from "../auth/auth.types";

@Injectable()
export class HuntsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordFind(user: SessionUser, input: FindShinyInput): Promise<ShinyNotification> {
    const result = await this.prisma.$transaction(async (transaction) => {
      const find = await transaction.shinyFind.create({
        data: {
          userId: user.id,
          username: user.username,
          ...input
        }
      });
      if (input.pokemonId !== undefined) {
        await transaction.pokemonCollection.upsert({
          where: { userId_pokemonId: { userId: user.id, pokemonId: input.pokemonId } },
          create: { userId: user.id, pokemonId: input.pokemonId },
          update: {}
        });
      }
      return find;
    });
    return toNotification(result);
  }

  async findUpdates(after: bigint, initial: boolean): Promise<ShinyNotification[]> {
    const rows = await this.prisma.shinyFind.findMany({
      where: initial ? undefined : { id: { gt: after } },
      orderBy: { id: initial ? "desc" : "asc" },
      take: initial ? 20 : 50
    });
    if (initial) rows.reverse();
    return rows.map(toNotification);
  }
}

function toNotification(record: {
  id: bigint;
  username: string;
  pokemonName: string;
  pokemonId: number | null;
  encounters: number;
  oddsNumerator: number;
  oddsDenominator: number;
  createdAt: Date;
}): ShinyNotification {
  return {
    id: record.id.toString(),
    username: record.username,
    pokemonName: record.pokemonName,
    pokemonId: record.pokemonId,
    encounters: record.encounters,
    oddsNumerator: record.oddsNumerator,
    oddsDenominator: record.oddsDenominator,
    createdAt: record.createdAt.toISOString()
  };
}
