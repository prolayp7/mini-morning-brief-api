import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InstrumentsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.instrument.findMany({
      where: { isActive: true },
      orderBy: { symbol: 'asc' },
    });
  }

  findOne(id: number) {
    return this.prisma.instrument.findUnique({
      where: { id },
    });
  }
}
