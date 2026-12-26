import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { InstrumentsModule } from './instruments/instruments.module';
import { WatchlistModule } from './watchlist/watchlist.module';
import { BriefModule } from './brief/brief.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    InstrumentsModule,
    WatchlistModule,
    BriefModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
