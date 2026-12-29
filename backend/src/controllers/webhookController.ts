import { NextFunction, Request, Response } from 'express';
import { OrderService } from '../services/orderService';
import { pagsmileWebhookSchema } from '../validators/schemas';

export class WebhookController {
  constructor(private readonly orderService = new OrderService()) {}

  public handlePagsmile = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const payload = pagsmileWebhookSchema.parse(req.body);
      const secret = req.header('x-webhook-secret');
      const result = await this.orderService.handlePagsmileWebhook(payload, secret);
      res.status(200).json({ data: result });
    } catch (error) {
      next(error);
    }
  };
}
