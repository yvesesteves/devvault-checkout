import { NextFunction, Request, Response } from 'express';
import { OrderService } from '../services/orderService';
import {
  createOrderSchema,
  listOrdersQuerySchema,
  retryPaymentSchema,
  simulatePaymentSchema,
  uuidParamSchema,
} from '../validators/schemas';

export class OrderController {
  constructor(private readonly orderService = new OrderService()) {}

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const body = createOrderSchema.parse(req.body);
      const idempotencyKey = req.header('idempotency-key');

      const result = await this.orderService.createOrderWithPayment(body, idempotencyKey);

      if (result.replayed) {
        res.setHeader('X-Idempotent-Replayed', 'true');
        res.status(200).json({ data: result.order, meta: { gateway: result.gateway, replayed: true } });
        return;
      }

      res.status(201).json({ data: result.order, meta: { gateway: result.gateway, replayed: false } });
    } catch (error) {
      next(error);
    }
  };

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = listOrdersQuerySchema.parse(req.query);
      const result = await this.orderService.listOrders(query);
      res.status(200).json({ data: result.items, meta: { pagination: result.pagination } });
    } catch (error) {
      next(error);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = uuidParamSchema.parse(req.params);
      const result = await this.orderService.getOrderById(id);
      res.status(200).json({ data: result.order, meta: { gateway: result.gateway } });
    } catch (error) {
      next(error);
    }
  };

  public cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = uuidParamSchema.parse(req.params);
      const result = await this.orderService.cancelOrder(id);
      res.status(200).json({ data: result.order });
    } catch (error) {
      next(error);
    }
  };

  public retry = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = uuidParamSchema.parse(req.params);
      const body = retryPaymentSchema.parse(req.body ?? {});
      const result = await this.orderService.retryPayment(id, body.paymentMethod);
      res.status(200).json({ data: result.order });
    } catch (error) {
      next(error);
    }
  };

  public sync = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = uuidParamSchema.parse(req.params);
      const result = await this.orderService.syncOrderPayment(id);
      res.status(200).json({ data: result.order, meta: { synced: result.synced } });
    } catch (error) {
      next(error);
    }
  };

  public simulate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = uuidParamSchema.parse(req.params);
      const body = simulatePaymentSchema.parse(req.body);
      const result = await this.orderService.simulateMockPayment(id, body);
      res.status(200).json({ data: result.order });
    } catch (error) {
      next(error);
    }
  };
}
