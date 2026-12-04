function toProductDTO(product) {
  return {
    id: product.id,
    name: product.name,
    category: product.category,
    price: product.price,
    stock: product.stock,
    description: product.description ?? null,
    image: product.image ?? '',
    createdAt: product.createdAt ?? null,
    updatedAt: product.updatedAt ?? null,
  };
}

module.exports = { toProductDTO };
