import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from "../generated/prisma/client.ts";
const databaseUrl = process.env.DATABASE_URL;
const schema = databaseUrl ? new URL(databaseUrl).searchParams.get('schema') : null;
const adapter = new PrismaPg({
  connectionString: databaseUrl
}, schema ? {
  schema
} : undefined);
const prisma = new PrismaClient({
  adapter
});
export default prisma;