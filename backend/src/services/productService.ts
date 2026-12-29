import { prisma } from '../config/prisma';
import { NotFoundError } from '../domain/appErrors';

export class ProductService {
  public async listActive() {
    return prisma.product.findMany({
      where: { active: true },
      orderBy: { priceCents: 'asc' },
    });
  }

  /** Permite buscar por UUID ou por slug amigável para URLs do frontend. */
  public async findByIdOrSlug(idOrSlug: string) {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);

    const product = await prisma.product.findFirst({
      where: {
        active: true,
        ...(isUuid ? { id: idOrSlug } : { slug: idOrSlug }),
      },
    });

    if (!product) {
      throw new NotFoundError('Produto não encontrado.');
    }

    return product;
  }
}
