import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { ChatModule } from "./chat/chat.module";
import { HuntsModule } from "./hunts/hunts.module";
import { PrismaModule } from "./prisma/prisma.module";
import { PokemonModule } from "./pokemon/pokemon.module";

@Module({
  imports: [PrismaModule, AuthModule, ChatModule, HuntsModule, PokemonModule]
})
export class AppModule {}
