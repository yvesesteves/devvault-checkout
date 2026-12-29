import { NextFunction, Request, Response } from 'express';
import { ProductService } from '../services/productService';

export class ProductController {
  constructor(private readonly productService = new ProductService()) {}

  public list = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const products = await this.productService.listActive();
      res.status(200).json({ data: products });
    } catch (error) {
      next(error);
    }
  };

  public getOne = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const product = await this.productService.findByIdOrSlug(String(req.params.idOrSlug));
      res.status(200).json({ data: product });
    } catch (error) {
      next(error);
    }
  };
}
