import type { Request, Response } from 'express';
import { asyncHandler } from '../../lib/async-handler.js';
import { getPipelineData } from './pipeline.service.js';

export const getPipelineHandler = asyncHandler(async (_req: Request, res: Response) => {
  const pipeline = await getPipelineData();
  res.json({ data: { pipeline } });
});
