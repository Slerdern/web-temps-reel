import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards
} from "@nestjs/common";
import { addPokemonToCollectionSchema, pokemonIdSchema } from "@shiny/shared";
import { CurrentUser } from "../auth/current-user.decorator";
import { SessionUser } from "../auth/auth.types";
import { SessionGuard } from "../auth/session.guard";
import { PokemonService } from "./pokemon.service";

@Controller("pokemon")
@UseGuards(SessionGuard)
export class PokemonController {
  constructor(private readonly pokemon: PokemonService) {}

  @Get("catalog")
  catalog() {
    return this.pokemon.getCatalog();
  }

  @Get("collection")
  collection(@CurrentUser() user: SessionUser) {
    return this.pokemon.getCollection(user.id);
  }

  @Post("collection")
  async addToCollection(
    @CurrentUser() user: SessionUser,
    @Body() body: unknown
  ) {
    const parsed = addPokemonToCollectionSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues[0]?.message ?? "Pokémon invalide.");
    }
    return this.pokemon.addToCollection(user.id, parsed.data.pokemonId);
  }

  @Delete("collection/:pokemonId")
  async removeFromCollection(
    @CurrentUser() user: SessionUser,
    @Param("pokemonId") rawPokemonId: string
  ) {
    const parsed = pokemonIdSchema.safeParse(Number(rawPokemonId));
    if (!parsed.success) throw new BadRequestException("Pokémon invalide.");
    await this.pokemon.removeFromCollection(user.id, parsed.data);
    return { success: true };
  }
}
