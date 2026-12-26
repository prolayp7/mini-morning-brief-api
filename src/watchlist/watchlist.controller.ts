import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { WatchlistService } from './watchlist.service';
import { CreateWatchlistDto } from './dto/create-watchlist.dto';
import { UpdateWatchlistInstrumentsDto } from './dto/update-watchlist-instruments.dto';
import { UpdateWatchlistDto } from './dto/update-watchlist.dto';

function parseId(value: string): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new BadRequestException('Watchlist ID must be a positive integer.');
  }
  return id;
}

@Controller('watchlist')
export class WatchlistController {
  constructor(private readonly watchlistService: WatchlistService) {}

  @Post()
  create(@Body() createWatchlistDto: CreateWatchlistDto) {
    return this.watchlistService.create(createWatchlistDto);
  }

  @Get()
  findAll() {
    return this.watchlistService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.watchlistService.findOne(parseId(id));
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateWatchlistDto: UpdateWatchlistDto,
  ) {
    return this.watchlistService.update(parseId(id), updateWatchlistDto);
  }

  @Patch(':id/instruments')
  updateInstruments(
    @Param('id') id: string,
    @Body() updateInstrumentsDto: UpdateWatchlistInstrumentsDto,
  ) {
    return this.watchlistService.updateInstruments(
      parseId(id),
      updateInstrumentsDto,
    );
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.watchlistService.remove(parseId(id));
  }
}
