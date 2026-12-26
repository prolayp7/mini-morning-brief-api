import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { InstrumentsService } from './instruments.service';

describe('InstrumentsService', () => {
  let service: InstrumentsService;
  const watchlist = {
    create: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstrumentsService,
        { provide: PrismaService, useValue: { instrument: {}, watchlist } },
      ],
    }).compile();

    service = module.get<InstrumentsService>(InstrumentsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('creates a watchlist when no id is supplied', async () => {
    const data = { name: 'Tech', description: 'Technology stocks' };
    watchlist.create.mockResolvedValue({ id: 1, ...data });

    await expect(service.upsertWatchlist(data)).resolves.toEqual({
      id: 1,
      ...data,
    });
    expect(watchlist.create).toHaveBeenCalledWith({ data });
    expect(watchlist.update).not.toHaveBeenCalled();
  });

  it('updates a watchlist when an id is supplied', async () => {
    const data = {
      id: 1,
      name: 'Tech',
      description: 'Technology stocks',
    };
    watchlist.update.mockResolvedValue(data);

    await expect(service.upsertWatchlist(data)).resolves.toEqual(data);
    expect(watchlist.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { name: data.name, description: data.description },
    });
    expect(watchlist.create).not.toHaveBeenCalled();
  });
});
