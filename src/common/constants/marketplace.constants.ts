export const ALLOWED_CURRENCIES = ['BOB', 'USD', 'PEN', 'ARS', 'CLP', 'MXN', 'COP'] as const;
export type AllowedCurrency = (typeof ALLOWED_CURRENCIES)[number];

export const CURRENCY_METADATA: Record<
  AllowedCurrency,
  { symbol: string; name: string; locale: string }
> = {
  BOB: { symbol: 'Bs', name: 'Boliviano', locale: 'es-BO' },
  USD: { symbol: '$', name: 'Dólar estadounidense', locale: 'en-US' },
  PEN: { symbol: 'S/', name: 'Sol peruano', locale: 'es-PE' },
  ARS: { symbol: '$', name: 'Peso argentino', locale: 'es-AR' },
  CLP: { symbol: '$', name: 'Peso chileno', locale: 'es-CL' },
  MXN: { symbol: '$', name: 'Peso mexicano', locale: 'es-MX' },
  COP: { symbol: '$', name: 'Peso colombiano', locale: 'es-CO' },
};

export const RESERVED_SLUGS = new Set([
  'admin',
  'administrator',
  'vendedor',
  'vendor',
  'seller',
  'tienda',
  'tiendas',
  'store',
  'stores',
  'producto',
  'productos',
  'product',
  'products',
  'categoria',
  'categorias',
  'carrito',
  'cart',
  'checkout',
  'pedido',
  'pedidos',
  'order',
  'orders',
  'login',
  'logout',
  'auth',
  'register',
  'registro',
  'api',
  'health',
  'docs',
  'uploads',
  'static',
  'assets',
  'public',
  'support',
  'soporte',
  'ayuda',
  'perfil',
  'cuenta',
  'planes',
]);

export const ALLOWED_THEME_FONTS = [
  'Inter',
  'Plus Jakarta Sans',
  'DM Sans',
  'Outfit',
  'Playfair Display',
] as const;

export const ALLOWED_LAYOUT_PRESETS = ['grid', 'minimal', 'editorial'] as const;
export const ALLOWED_BORDER_RADII = ['sm', 'md', 'lg'] as const;

export const DEFAULT_STORE_THEME = {
  primaryColor: '#2563EB',
  accentColor: '#0F172A',
  backgroundColor: '#F8FAFC',
  fontFamily: 'Plus Jakarta Sans' as const,
  layoutPreset: 'grid' as const,
  borderRadius: 'md' as const,
};
