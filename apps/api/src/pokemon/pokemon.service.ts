import {
  Injectable,
  ServiceUnavailableException
} from "@nestjs/common";
import {
  CollectedPokemon,
  PokemonCatalogEntry
} from "@shiny/shared";
import { PrismaService } from "../prisma/prisma.service";

const CATALOG_URL = "https://tyradex.app/api/v1/pokemon";
const CATALOG_CACHE_MS = 6 * 60 * 60 * 1000;

@Injectable()
export class PokemonService {
  private catalogCache: PokemonCatalogEntry[] | null = null;
  private catalogExpiresAt = 0;
  private catalogRequest: Promise<PokemonCatalogEntry[]> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async getCatalog(): Promise<PokemonCatalogEntry[]> {
    if (this.catalogCache && Date.now() < this.catalogExpiresAt) {
      return this.catalogCache;
    }
    if (this.catalogRequest) return this.catalogRequest;

    this.catalogRequest = this.fetchCatalog();
    try {
      this.catalogCache = await this.catalogRequest;
      this.catalogExpiresAt = Date.now() + CATALOG_CACHE_MS;
      return this.catalogCache;
    } finally {
      this.catalogRequest = null;
    }
  }

  async getCollection(userId: string): Promise<CollectedPokemon[]> {
    const records = await this.prisma.pokemonCollection.findMany({
      where: { userId },
      orderBy: { caughtAt: "desc" }
    });
    return records.map((record) => ({
      pokemonId: record.pokemonId,
      caughtAt: record.caughtAt.toISOString()
    }));
  }

  async addToCollection(userId: string, pokemonId: number): Promise<CollectedPokemon> {
    const record = await this.prisma.pokemonCollection.upsert({
      where: { userId_pokemonId: { userId, pokemonId } },
      create: { userId, pokemonId },
      update: {}
    });
    return { pokemonId: record.pokemonId, caughtAt: record.caughtAt.toISOString() };
  }

  async removeFromCollection(userId: string, pokemonId: number): Promise<void> {
    await this.prisma.pokemonCollection.deleteMany({ where: { userId, pokemonId } });
  }

  private async fetchCatalog(): Promise<PokemonCatalogEntry[]> {
    try {
      const response = await fetch(CATALOG_URL, { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error(`Tyradex a répondu avec le statut ${response.status}.`);
      const data: unknown = await response.json();
      if (!Array.isArray(data)) throw new Error("Le catalogue Pokémon reçu est invalide.");

      const entries = data.flatMap((item): PokemonCatalogEntry[] => {
        if (!isRecord(item) || !isRecord(item.name) || !isRecord(item.sprites)) return [];
        const id = item.pokedex_id;
        const generation = item.generation;
        const frenchName = item.name.fr;
        const englishName = item.name.en;
        const sprite = item.sprites.regular;
        const shinySprite = item.sprites.shiny;
        if (
          typeof id !== "number" || !Number.isInteger(id) || id < 1 || id > 1025 ||
          typeof generation !== "number" || !Number.isInteger(generation) || generation < 1 || generation > 9 ||
          typeof frenchName !== "string" || typeof englishName !== "string"
        ) return [];
        return [{
          id,
          generation,
          names: { fr: frenchName, en: englishName },
          sprite: typeof sprite === "string" ? sprite : null,
          shinySprite: typeof shinySprite === "string" ? shinySprite : null
        }];
      });

      if (entries.length < 1000) throw new Error("Le catalogue Pokémon est incomplet.");
      return entries;
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Erreur inconnue.";
      throw new ServiceUnavailableException(`Catalogue Pokémon indisponible : ${detail}`);
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
