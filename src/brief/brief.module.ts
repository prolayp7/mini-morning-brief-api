import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { BriefService } from './brief.service';
import { BriefController } from './brief.controller';

@Module({
  imports: [PrismaModule],
  controllers: [BriefController],
  providers: [BriefService],
})
export class BriefModule {}
