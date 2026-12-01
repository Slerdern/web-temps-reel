import { z } from "zod";

export const ROOM_LIST = [
  { id: "general", name: "Général" },
  { id: "debutants", name: "Débutants" },
  { id: "pokemon-rouge-bleu", name: "Rouge & Bleu" },
  { id: "pokemon-or-argent", name: "Or & Argent" },
  { id: "pokemon-rubis-saphir", name: "Rubis & Saphir" },
  { id: "pokemon-diamant-perle", name: "Diamant & Perle" },
  { id: "pokemon-noir-blanc", name: "Noir & Blanc" },
  { id: "pokemon-xy", name: "XY" },
  { id: "pokemon-ecarlate-violet", name: "Écarlate & Violet" },
  { id: "entraide", name: "Conseils & entraide" }
] as const;

export const registerSchema = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[\p{L}\p{N}_-]+$/u),
  password: z.string().min(10).max(72)
});

export const loginSchema = z.object({
  username: z.string().trim().min(1).max(24),
  password: z.string().min(1).max(72)
});

export const chatJoinSchema = z.object({
  roomId: z.string().refine((id) => ROOM_LIST.some((room) => room.id === id))
});

export const chatHistoryRequestSchema = z.object({
  roomId: z.string().refine((id) => ROOM_LIST.some((room) => room.id === id)),
  beforeId: z.string().regex(/^\d+$/)
});

export const chatMessageSchema = z.object({
  roomId: z.string().refine((id) => ROOM_LIST.some((room) => room.id === id)),
  content: z.string().trim().min(1).max(1000)
});

export const pokemonIdSchema = z.number().int().min(1).max(1025);

export const findShinySchema = z.object({
  pokemonName: z.string().trim().min(1).max(60),
  pokemonId: pokemonIdSchema.optional(),
  encounters: z.number().int().min(1).max(10_000_000),
  oddsNumerator: z.number().int().min(1).max(1_000_000),
  oddsDenominator: z.number().int().min(2).max(1_000_000)
}).refine((value) => value.oddsNumerator < value.oddsDenominator, {
  message: "Le numérateur doit être inférieur au dénominateur."
});

export const addPokemonToCollectionSchema = z.object({
  pokemonId: pokemonIdSchema
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChatMessageInput = z.infer<typeof chatMessageSchema>;
export type FindShinyInput = z.infer<typeof findShinySchema>;
export type AddPokemonToCollectionInput = z.infer<typeof addPokemonToCollectionSchema>;

export interface PokemonCatalogEntry {
  id: number;
  generation: number;
  names: {
    fr: string;
    en: string;
  };
  sprite: string | null;
  shinySprite: string | null;
}

export interface CollectedPokemon {
  pokemonId: number;
  caughtAt: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface ShinyNotification {
  id: string;
  username: string;
  pokemonName: string;
  pokemonId: number | null;
  encounters: number;
  oddsNumerator: number;
  oddsDenominator: number;
  createdAt: string;
}
