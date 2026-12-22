import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface SeedProduct {
  categoryName: string;
  brandName: string;
  nombre: string;
  sku: string;
  descripcion: string;
  precio: number;
  enOferta?: boolean;
  precioOferta?: number | null;
  mostrarPrecio?: boolean;
  stock: number;
  imagen_url: string;
}

const CATEGORIES = [
  'Cámaras de Seguridad',
  'Routers y Redes',
  'Cables y Accesorios',
] as const;

const NEW_BRANDS = ['HIKVISION', 'DAHUA', 'TP-LINK', 'UBIQUITI', 'PANDUIT', 'DIXON'] as const;

const PRODUCTS: SeedProduct[] = [
  // ── 8 Cámaras de Seguridad (HIKVISION & DAHUA) ──
  {
    categoryName: 'Cámaras de Seguridad',
    brandName: 'HIKVISION',
    nombre: 'Cámara Bullet Hikvision ColorVu 2MP Full HD',
    sku: 'HIK-DS2CE10DF0T',
    descripcion: 'Cámara bullet exterior con tecnología ColorVu para imagen a color las 24 horas, lente 2.8mm y protección IP67 contra lluvia y polvo.',
    precio: 165.0,
    enOferta: true,
    precioOferta: 139.0,
    stock: 25,
    imagen_url: '/products/cam-bullet.jpg',
  },
  {
    categoryName: 'Cámaras de Seguridad',
    brandName: 'HIKVISION',
    nombre: 'Cámara Domo Hikvision 4MP AcuSense IP PoE',
    sku: 'HIK-DS2CD2143G2',
    descripcion: 'Cámara domo antivandálica IK10 de 4MP con detección inteligente de personas y vehículos AcuSense, alimentación PoE y ranura microSD.',
    precio: 380.0,
    stock: 14,
    imagen_url: '/products/cam-dome.jpg',
  },
  {
    categoryName: 'Cámaras de Seguridad',
    brandName: 'HIKVISION',
    nombre: 'Cámara PTZ Hikvision 2MP Zoom Óptico 25x',
    sku: 'HIK-DS2DE4225IW',
    descripcion: 'Domo PTZ motorizado de alta velocidad con zoom óptico 25x, visión nocturna IR hasta 100 metros y seguimiento inteligente para exteriores.',
    precio: 1290.0,
    enOferta: true,
    precioOferta: 1150.0,
    stock: 4,
    imagen_url: '/products/cam-ptz.jpg',
  },
  {
    categoryName: 'Cámaras de Seguridad',
    brandName: 'HIKVISION',
    nombre: 'Cámara Wi-Fi Interior Hikvision 360° 2K',
    sku: 'HIK-CS-C6N-2K',
    descripcion: 'Cámara Wi-Fi giratoria 360° para interiores con resolución 2K, audio bidireccional, seguimiento de movimiento y control desde app móvil.',
    precio: 185.0,
    stock: 32,
    imagen_url: '/products/cam-wifi.jpg',
  },
  {
    categoryName: 'Cámaras de Seguridad',
    brandName: 'DAHUA',
    nombre: 'Cámara Bullet Dahua Full-Color 5MP Exterior IP67',
    sku: 'DAH-HAC-HFW1509T',
    descripcion: 'Cámara bullet metálica de 5MP con tecnología Full-Color e iluminación cálida integrada hasta 20m para exteriores exigentes.',
    precio: 210.0,
    enOferta: true,
    precioOferta: 179.0,
    stock: 18,
    imagen_url: '/products/cam-bullet.jpg',
  },
  {
    categoryName: 'Cámaras de Seguridad',
    brandName: 'DAHUA',
    nombre: 'Cámara Domo Dahua WizSense 2MP con Micrófono',
    sku: 'DAH-IPC-HDW2241T',
    descripcion: 'Cámara domo IP WizSense 2MP con micrófono integrado, WDR real de 120dB, compresión H.265+ y carcasa resistente IP67.',
    precio: 245.0,
    stock: 20,
    imagen_url: '/products/cam-dome.jpg',
  },
  {
    categoryName: 'Cámaras de Seguridad',
    brandName: 'DAHUA',
    nombre: 'Cámara PTZ Dahua 4MP Starlight Exterior',
    sku: 'DAH-SD49425XB',
    descripcion: 'Cámara PTZ profesional 4MP con sensor Starlight, zoom óptico 25x, analítica perimetral SMD Plus y alcance infrarrojo de 100m.',
    precio: 1450.0,
    mostrarPrecio: false,
    stock: 6,
    imagen_url: '/products/cam-ptz.jpg',
  },
  {
    categoryName: 'Cámaras de Seguridad',
    brandName: 'DAHUA',
    nombre: 'Kit Videovigilancia Dahua 4 Cámaras 2MP + DVR 1TB',
    sku: 'DAH-KIT-4CH-1TB',
    descripcion: 'Kit completo de seguridad con 4 cámaras Full HD 1080p, grabador DVR de 4 canales con disco duro de 1TB, cables y fuentes de poder.',
    precio: 890.0,
    enOferta: true,
    precioOferta: 799.0,
    stock: 10,
    imagen_url: '/products/cam-kit.jpg',
  },

  // ── 6 Routers y Redes (TP-LINK & UBIQUITI) ──
  {
    categoryName: 'Routers y Redes',
    brandName: 'TP-LINK',
    nombre: 'Router Wi-Fi 6 TP-Link Archer AX55 AX3000 Dual Band',
    sku: 'TPL-ARCHER-AX55',
    descripcion: 'Router inalámbrico Wi-Fi 6 de doble banda hasta 3000 Mbps con 4 antenas de alta ganancia, puertos Gigabit y seguridad HomeShield.',
    precio: 329.0,
    enOferta: true,
    precioOferta: 289.0,
    stock: 22,
    imagen_url: '/products/router-wifi6.jpg',
  },
  {
    categoryName: 'Routers y Redes',
    brandName: 'TP-LINK',
    nombre: 'Router TP-Link Archer C6 AC1200 Gigabit MU-MIMO',
    sku: 'TPL-ARCHER-C6',
    descripcion: 'Router dual band AC1200 con 5 puertos Gigabit, tecnología MU-MIMO y Beamforming para una conexión estable en hogar y oficina.',
    precio: 159.0,
    stock: 35,
    imagen_url: '/products/router-wifi6.jpg',
  },
  {
    categoryName: 'Routers y Redes',
    brandName: 'TP-LINK',
    nombre: 'Sistema Mesh Wi-Fi 6 TP-Link Deco X50 (Pack x2)',
    sku: 'TPL-DECO-X50-2P',
    descripcion: 'Sistema Wi-Fi Mesh AX3000 de 2 nodos para cobertura uniforme sin zonas muertas hasta 420 m² y soporte para más de 150 dispositivos.',
    precio: 649.0,
    stock: 12,
    imagen_url: '/products/router-mesh.jpg',
  },
  {
    categoryName: 'Routers y Redes',
    brandName: 'TP-LINK',
    nombre: 'Switch PoE TP-Link 8 Puertos Gigabit 66W para Cámaras',
    sku: 'TPL-TL-SG1008P',
    descripcion: 'Switch metálico de 8 puertos Gigabit con 4 puertos PoE+ (66W totales), plug and play, ideal para alimentar cámaras IP y access points.',
    precio: 275.0,
    stock: 16,
    imagen_url: '/products/switch-poe.jpg',
  },
  {
    categoryName: 'Routers y Redes',
    brandName: 'UBIQUITI',
    nombre: 'Access Point Ubiquiti UniFi U6+ Wi-Fi 6 Empresarial',
    sku: 'UBQ-U6-PLUS',
    descripcion: 'Punto de acceso de montaje en techo Wi-Fi 6 dual band de alto rendimiento con alimentación PoE y gestión centralizada mediante UniFi.',
    precio: 540.0,
    enOferta: true,
    precioOferta: 489.0,
    stock: 9,
    imagen_url: '/products/router-mesh.jpg',
  },
  {
    categoryName: 'Routers y Redes',
    brandName: 'UBIQUITI',
    nombre: 'Router Balanceador Ubiquiti EdgeRouter X 5 Puertos',
    sku: 'UBQ-ER-X',
    descripcion: 'Router cableado Gigabit compacto de 5 puertos con balanceo de carga multi-WAN, VLAN, VPN y passthrough PoE para redes empresariales.',
    precio: 310.0,
    stock: 5,
    imagen_url: '/products/switch-poe.jpg',
  },

  // ── 6 Cables y Accesorios (PANDUIT & DIXON) ──
  {
    categoryName: 'Cables y Accesorios',
    brandName: 'PANDUIT',
    nombre: 'Cable UTP Cat 6 Panduit 100% Cobre Caja x 305m',
    sku: 'PAN-PUP6004BU',
    descripcion: 'Bobina de cable de red UTP Categoría 6 100% cobre 23 AWG certificado para Gigabit Ethernet, PoE y sistemas de videovigilancia IP.',
    precio: 680.0,
    enOferta: true,
    precioOferta: 620.0,
    stock: 15,
    imagen_url: '/products/cable-patch.jpg',
  },
  {
    categoryName: 'Cables y Accesorios',
    brandName: 'PANDUIT',
    nombre: 'Patch Cord Cat 6 Panduit Certificado 3 Metros Azul',
    sku: 'PAN-UTPSP3MBU',
    descripcion: 'Cable de parcheo UTP Categoría 6 de 3 metros con conectores RJ45 moldeados y bota antienredo, probado al 100% en fábrica.',
    precio: 24.0,
    stock: 80,
    imagen_url: '/products/cable-patch.jpg',
  },
  {
    categoryName: 'Cables y Accesorios',
    brandName: 'DIXON',
    nombre: 'Cable UTP Cat 5e Dixon Exterior Doble Chaqueta x 305m',
    sku: 'DIX-UTP5E-EXT',
    descripcion: 'Cable UTP Categoría 5e para intemperie con doble chaqueta PE resistente a rayos UV y humedad, ideal para tendidos exteriores.',
    precio: 345.0,
    stock: 18,
    imagen_url: '/products/cable-patch.jpg',
  },
  {
    categoryName: 'Cables y Accesorios',
    brandName: 'DIXON',
    nombre: 'Cable Coaxial RG59 + Alimentación CCTV Bobina x 100m',
    sku: 'DIX-RG59-PWR100',
    descripcion: 'Cable siamés RG59 con par de energía 2x0.5mm² en bobina de 100 metros para instalaciones profesionales de cámaras analógicas HDCVI/HDTVI.',
    precio: 145.0,
    stock: 24,
    imagen_url: '/products/cable-patch.jpg',
  },
  {
    categoryName: 'Cables y Accesorios',
    brandName: 'PANDUIT',
    nombre: 'Patch Cord Cat 6A Blindado S/FTP 2 Metros',
    sku: 'PAN-STP6X2MIG',
    descripcion: 'Cable de parcheo blindado Categoría 6A de 2 metros para enlaces de 10 Gbps en racks, centros de datos y entornos con interferencia.',
    precio: 32.0,
    stock: 60,
    imagen_url: '/products/cable-patch.jpg',
  },
  {
    categoryName: 'Cables y Accesorios',
    brandName: 'DIXON',
    nombre: 'Pack x100 Conectores RJ45 Cat 6 Pass-Through + Botas',
    sku: 'DIX-RJ45-C6-100',
    descripcion: 'Bolsa de 100 conectores RJ45 Cat 6 de paso directo (pass-through) con pines bañados en oro y botas protectoras para ponchado rápido.',
    precio: 68.0,
    stock: 45,
    imagen_url: '/products/cable-patch.jpg',
  },
];

async function findOrCreateCategory(nombre: string) {
  const existing = await prisma.category.findFirst({ where: { nombre } });
  if (existing) {
    return prisma.category.update({
      where: { id: existing.id },
      data: { estado: true },
    });
  }
  return prisma.category.create({ data: { nombre, estado: true } });
}

async function findOrCreateBrand(nombre: string) {
  const existing = await prisma.brand.findFirst({
    where: { nombre: { equals: nombre, mode: 'insensitive' } },
  });
  if (existing) {
    return prisma.brand.update({
      where: { id: existing.id },
      data: { estado: true },
    });
  }
  return prisma.brand.create({ data: { nombre, estado: true } });
}

async function main() {
  console.log('🧹 Limpiando productos anteriores...');

  // 1. Eliminar físicamente los productos que no tienen pedidos asociados
  const newSkus = PRODUCTS.map((p) => p.sku);
  const deleted = await prisma.product.deleteMany({
    where: {
      sku: { notIn: newSkus },
      orderItems: { none: {} },
    },
  });
  console.log(`   • Productos eliminados físicamente: ${deleted.count}`);

  // 2. Desactivar (soft delete) los productos antiguos referenciados por OrderItem (onDelete: Restrict)
  const deactivated = await prisma.product.updateMany({
    where: {
      sku: { notIn: newSkus },
    },
    data: { estado: false },
  });
  console.log(`   • Productos desactivados por historial de pedidos: ${deactivated.count}`);

  // 3. Desactivar la antigua categoría "Herramientas"
  await prisma.category.updateMany({
    where: { nombre: 'Herramientas' },
    data: { estado: false },
  });

  // 4. Asegurar categorías activas
  console.log('📁 Configurando categorías...');
  const categoryMap = new Map<string, string>();
  for (const nombre of CATEGORIES) {
    const cat = await findOrCreateCategory(nombre);
    categoryMap.set(nombre, cat.id);
  }

  // 5. Asegurar marcas activas (conservando logo_url existente de HIKVISION/DAHUA)
  console.log('🏷️ Configurando marcas...');
  const brandMap = new Map<string, string>();
  for (const nombre of NEW_BRANDS) {
    const brand = await findOrCreateBrand(nombre);
    brandMap.set(nombre, brand.id);
  }

  // 6. Insertar / actualizar los 20 productos
  console.log('📦 Sembrando 20 productos...');
  for (const item of PRODUCTS) {
    const categoryId = categoryMap.get(item.categoryName);
    const brandId = brandMap.get(item.brandName) ?? null;
    if (!categoryId) throw new Error(`Categoría no encontrada: ${item.categoryName}`);

    await prisma.product.upsert({
      where: { sku: item.sku },
      update: {
        categoryId,
        brandId,
        nombre: item.nombre,
        descripcion: item.descripcion,
        precio: item.precio,
        enOferta: item.enOferta ?? false,
        precioOferta: item.precioOferta ?? null,
        mostrarPrecio: item.mostrarPrecio ?? true,
        stock: item.stock,
        imagen_url: item.imagen_url,
        estado: true,
      },
      create: {
        categoryId,
        brandId,
        nombre: item.nombre,
        sku: item.sku,
        descripcion: item.descripcion,
        precio: item.precio,
        enOferta: item.enOferta ?? false,
        precioOferta: item.precioOferta ?? null,
        mostrarPrecio: item.mostrarPrecio ?? true,
        stock: item.stock,
        imagen_url: item.imagen_url,
        estado: true,
      },
    });
  }

  const [activeProducts, activeCategories, activeBrands] = await Promise.all([
    prisma.product.count({ where: { estado: true } }),
    prisma.category.count({ where: { estado: true } }),
    prisma.brand.count({ where: { estado: true } }),
  ]);

  console.log('✅ Catálogo actualizado correctamente:');
  console.log(`   • Productos activos: ${activeProducts}`);
  console.log(`   • Categorías activas: ${activeCategories}`);
  console.log(`   • Marcas activas: ${activeBrands}`);
}

main()
  .catch((e) => {
    console.error('❌ Error en seedProducts:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
