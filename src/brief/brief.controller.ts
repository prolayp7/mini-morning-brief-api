import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { BriefService } from './brief.service';

function parseWatchlistId(value?: string): number | undefined {
  if (value === undefined) return undefined;
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new BadRequestException(
      'watchlistId must be a positive integer.',
    );
  }
  return id;
}

@Controller('brief')
export class BriefController {
  constructor(private readonly briefService: BriefService) {}

  @Get()
  findByDate(
    @Query('date') date?: string,
    @Query('watchlistId') watchlistId?: string,
  ) {
    return this.briefService.findByDate(date, parseWatchlistId(watchlistId));
  }
}
