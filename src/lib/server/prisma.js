import { PrismaClient } from '@prisma/client';

/** El pooler de Supabase en modo sesión admite pocos clientes. */
function urlConTope(valor) {
	if (!valor || valor.includes('connection_limit=')) return valor;
	const separador = valor.includes('?') ? '&' : '?';
	return `${valor}${separador}connection_limit=1`;
}

const globalForPrisma = globalThis;
const url = urlConTope(process.env.DATABASE_URL);

export const prisma = globalForPrisma.prisma ?? new PrismaClient(url ? { datasourceUrl: url } : undefined);

if (process.env.NODE_ENV !== 'production') {
	globalForPrisma.prisma = prisma;
}
