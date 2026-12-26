import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { WatchlistService } from './watchlist.service';

describe('WatchlistService', () => {
  let service: WatchlistService;
  const watchlist = {
    create: jest.fn(),
    update: jest.fn(),
    findUnique: jest.fn(),
  };
  const instrument = { findMany: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WatchlistService,
        { provide: PrismaService, useValue: { watchlist, instrument } },
      ],
    }).compile();

    service = module.get<WatchlistService>(WatchlistService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('creates a watchlist when no id is supplied', async () => {
    const data = { name: 'Tech', description: 'Technology stocks' };
    watchlist.create.mockResolvedValue({ id: 1, ...data });

    await expect(service.create(data)).resolves.toEqual({
      id: 1,
      ...data,
    });
    expect(watchlist.create).toHaveBeenCalledWith({
      data,
      include: { instruments: { include: { instrument: true } } },
    });
    expect(watchlist.update).not.toHaveBeenCalled();
  });

  it('updates a watchlist when an id is supplied', async () => {
    const data = {
      id: 1,
      name: 'Tech',
      description: 'Technology stocks',
    };
    watchlist.update.mockResolvedValue(data);

    await expect(service.create(data)).resolves.toEqual(data);
    expect(watchlist.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { name: data.name, description: data.description },
      include: { instruments: { include: { instrument: true } } },
    });
    expect(watchlist.create).not.toHaveBeenCalled();
  });

  it('replaces a watchlist membership after validating active instruments', async () => {
    watchlist.findUnique.mockResolvedValue({ id: 1 });
    instrument.findMany.mockResolvedValue([{ id: 4 }, { id: 8 }]);
    watchlist.update.mockResolvedValue({ id: 1, instruments: [] });

    await expect(
      service.updateInstruments(1, { instrumentIds: [4, 8] }),
    ).resolves.toEqual({ id: 1, instruments: [] });

    expect(watchlist.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      select: { id: true },
    });
    expect(instrument.findMany).toHaveBeenCalledWith({
      where: { id: { in: [4, 8] }, isActive: true },
      select: { id: true },
    });
    expect(watchlist.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: {
        instruments: {
          deleteMany: {},
          create: [
            { instrument: { connect: { id: 4 } } },
            { instrument: { connect: { id: 8 } } },
          ],
        },
      },
      include: { instruments: { include: { instrument: true } } },
    });
  });

});
