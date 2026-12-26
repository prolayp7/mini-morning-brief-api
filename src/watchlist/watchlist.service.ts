import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWatchlistDto } from './dto/create-watchlist.dto';
import { UpdateWatchlistInstrumentsDto } from './dto/update-watchlist-instruments.dto';
import { UpdateWatchlistDto } from './dto/update-watchlist.dto';

const watchlistInclude = {
  instruments: {
    include: {
      instrument: true,
    },
  },
} as const;

@Injectable()
export class WatchlistService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createWatchlistDto: CreateWatchlistDto) {
    const { id, name, description } = createWatchlistDto;

    if (id !== undefined) {
      return this.prisma.watchlist.update({
        where: { id },
        data: {
          ...(name === undefined ? {} : { name }),
          ...(description === undefined
            ? {}
            : { description: description ?? '' }),
        },
        include: watchlistInclude,
      });
    }

    if (name === undefined) {
      throw new BadRequestException('Name is required to create a watchlist.');
    }

    return this.prisma.watchlist.create({
      data: { name, description: description ?? '' },
      include: watchlistInclude,
    });
  }

  async update(id: number, updateWatchlistDto: UpdateWatchlistDto) {
    const { name, description } = updateWatchlistDto;

    return this.prisma.watchlist.update({
      where: { id },
      data: {
        ...(name === undefined ? {} : { name }),
        ...(description === undefined
          ? {}
          : { description: description ?? '' }),
      },
      include: watchlistInclude,
    });
  }

  async remove(id: number) {
    return this.prisma.watchlist.delete({
      where: { id },
    });
  }

  async findAll() {
    return this.prisma.watchlist.findMany({
      include: watchlistInclude,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number) {
    return this.prisma.watchlist.findUnique({
      where: { id },
      include: watchlistInclude,
    });
  }

  async updateInstruments(
    id: number,
    updateInstrumentsDto: UpdateWatchlistInstrumentsDto,
  ) {
    const { instrumentIds } = updateInstrumentsDto;
    if (
      !Array.isArray(instrumentIds) ||
      !instrumentIds.every(
        (instrumentId: unknown) =>
          Number.isSafeInteger(instrumentId) && Number(instrumentId) > 0,
      )
    ) {
      throw new BadRequestException(
        'instrumentIds must be an array of positive integer IDs.',
      );
    }

    const watchlist = await this.prisma.watchlist.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!watchlist) {
      throw new NotFoundException(`Watchlist ${id} was not found.`);
    }

    const uniqueIds = [...new Set(instrumentIds)];
    const instruments = uniqueIds.length
      ? await this.prisma.instrument.findMany({
          where: { id: { in: uniqueIds }, isActive: true },
          select: { id: true },
        })
      : [];
    if (instruments.length !== uniqueIds.length) {
      throw new BadRequestException(
        'instrumentIds must refer to active instruments.',
      );
    }

    return this.prisma.watchlist.update({
      where: { id },
      data: {
        instruments: {
          deleteMany: {},
          create: uniqueIds.map((instrumentId) => ({
            instrument: { connect: { id: instrumentId } },
          })),
        },
      },
      include: watchlistInclude,
    });
  }
}
