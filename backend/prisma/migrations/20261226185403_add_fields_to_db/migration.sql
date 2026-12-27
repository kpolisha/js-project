-- AlterTable
ALTER TABLE "DeliveryAddress" ADD COLUMN     "entrance" TEXT,
ADD COLUMN     "floor" TEXT;

-- AlterTable
ALTER TABLE "Dish" ADD COLUMN     "stock" INTEGER NOT NULL DEFAULT 0;
