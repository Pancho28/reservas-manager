import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Iniciando seed de datos maestros para ReservasManager...');

  // 1. Ciudad base
  const city = await prisma.city.upsert({
    where: { slug: 'caracas' },
    create: {
      id: 'c1f7a290-75d1-4cb3-91ea-02a83e020001',
      name: 'Caracas',
      slug: 'caracas',
      country: 'Venezuela',
      timezone: 'America/Caracas',
      isActive: true,
    },
    update: {},
  });
  console.log(`Ciudad creada/verificada: ${city.name} (${city.id})`);

  // 2. Restaurante base
  const restaurant = await prisma.restaurant.upsert({
    where: { slug: 'la-trattoria-bella-vista' },
    create: {
      id: 'f5e9d381-8b01-441f-a2e1-4c5b6a789012',
      cityId: city.id,
      name: 'La Trattoria Bella Vista',
      slug: 'la-trattoria-bella-vista',
      description: 'Cocina tradicional italiana artesanal y pastas frescas en Las Mercedes.',
      address: 'Av. Principal de Las Mercedes, Caracas',
      maxPaxPerSlot: 25,
      isActive: true,
    },
    update: {},
  });
  console.log(`Restaurante creado/verificado: ${restaurant.name} (${restaurant.id})`);

  // 3. Zona y Mesas de prueba
  const zone = await prisma.restaurantZone.upsert({
    where: { id: 'e1e9d381-8b01-441f-a2e1-4c5b6a789012' },
    create: {
      id: 'e1e9d381-8b01-441f-a2e1-4c5b6a789012',
      restaurantId: restaurant.id,
      name: 'Salón Principal',
      displayOrder: 1,
    },
    update: {},
  });

  const tables = [
    { identifier: 'MESA-01', capacity: 2, gridX: 10, gridY: 15 },
    { identifier: 'MESA-02', capacity: 4, gridX: 10, gridY: 40 },
    { identifier: 'MESA-03', capacity: 4, gridX: 35, gridY: 15 },
    { identifier: 'MESA-04', capacity: 6, gridX: 35, gridY: 40 },
  ];

  for (const t of tables) {
    await prisma.table.upsert({
      where: {
        restaurantId_identifier: {
          restaurantId: restaurant.id,
          identifier: t.identifier,
        },
      },
      create: {
        restaurantId: restaurant.id,
        zoneId: zone.id,
        identifier: t.identifier,
        capacity: t.capacity,
        gridX: t.gridX,
        gridY: t.gridY,
        status: 'AVAILABLE',
        isActive: true,
      },
      update: {},
    });
  }

  console.log(`Zonas y 4 mesas creadas para ${restaurant.name}.`);
  console.log('Seed completado con éxito.');
}

main()
  .catch((e) => {
    console.error('Error durante la ejecución del seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
