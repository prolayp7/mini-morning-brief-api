import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import request from 'supertest';
import { App } from 'supertest/types';
import { WatchlistModule } from './../src/watchlist/watchlist.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Watchlist API (e2e)', () => {
  let app: INestApplication<App>;

  const watchlist = {
    id: 1,
    name: 'Morning',
    description: 'Daily briefing',
    instruments: [],
  };

  const watchlistMock = {
    create: jest.fn<(args: unknown) => Promise<typeof watchlist>>(),
    update: jest.fn<(args: unknown) => Promise<typeof watchlist>>(),
    delete:
      jest.fn<(args: { where: { id: number } }) => Promise<typeof watchlist>>(),
    findMany: jest.fn<(args: unknown) => Promise<(typeof watchlist)[]>>(),
    findUnique:
      jest.fn<(args: unknown) => Promise<(typeof watchlist) | null>>(),
  };
  const instrumentMock = {
    findMany: jest.fn<
      (args: unknown) => Promise<{ id: number }[]>
    >(),
  };

  beforeEach(async () => {
    watchlistMock.create.mockResolvedValue(watchlist);
    watchlistMock.update.mockResolvedValue(watchlist);
    watchlistMock.delete.mockResolvedValue(watchlist);
    watchlistMock.findMany.mockResolvedValue([watchlist]);
    watchlistMock.findUnique.mockResolvedValue(watchlist);
    instrumentMock.findMany.mockResolvedValue([{ id: 1 }]);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [WatchlistModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ watchlist: watchlistMock, instrument: instrumentMock })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  it('POST /watchlist creates a watchlist', async () => {
    await request(app.getHttpServer())
      .post('/watchlist')
      .send({ name: watchlist.name, description: watchlist.description })
      .expect(201)
      .expect(watchlist);

    expect(watchlistMock.create).toHaveBeenCalled();
  });

  it('GET /watchlist returns all watchlists', async () => {
    await request(app.getHttpServer())
      .get('/watchlist')
      .expect(200)
      .expect([watchlist]);

    expect(watchlistMock.findMany).toHaveBeenCalledWith({
      include: { instruments: { include: { instrument: true } } },
      orderBy: { id: 'asc' },
    });
  });

  it('GET /watchlist/:id returns one watchlist', async () => {
    await request(app.getHttpServer())
      .get('/watchlist/1')
      .expect(200)
      .expect(watchlist);

    expect(watchlistMock.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      include: { instruments: { include: { instrument: true } } },
    });
  });

  it('PATCH /watchlist/:id updates a watchlist', async () => {
    await request(app.getHttpServer())
      .patch('/watchlist/1')
      .send({ name: 'Updated morning' })
      .expect(200)
      .expect(watchlist);

    expect(watchlistMock.update).toHaveBeenCalled();
  });

  it('PATCH /watchlist/:id/instruments replaces watchlist membership', async () => {
    await request(app.getHttpServer())
      .patch('/watchlist/1/instruments')
      .send({ instrumentIds: [1] })
      .expect(200)
      .expect(watchlist);

    expect(instrumentMock.findMany).toHaveBeenCalledWith({
      where: { id: { in: [1] }, isActive: true },
      select: { id: true },
    });
    expect(watchlistMock.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: {
        instruments: {
          deleteMany: {},
          create: [{ instrument: { connect: { id: 1 } } }],
        },
      },
      include: { instruments: { include: { instrument: true } } },
    });
  });

  it('rejects malformed watchlist IDs and membership IDs', async () => {
    await request(app.getHttpServer())
      .patch('/watchlist/nope/instruments')
      .send({ instrumentIds: [1] })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/watchlist/1/instruments')
      .send({ instrumentIds: ['1'] })
      .expect(400);
  });

  it('DELETE /watchlist/:id removes a watchlist', async () => {
    await request(app.getHttpServer())
      .delete('/watchlist/1')
      .expect(200)
      .expect(watchlist);

    expect(watchlistMock.delete).toHaveBeenCalledWith({
      where: { id: 1 },
    });
  });
});
