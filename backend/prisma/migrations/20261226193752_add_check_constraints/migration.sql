ALTER TABLE "Dish" ADD CONSTRAINT dish_price_check CHECK (price > 0);
ALTER TABLE "Dish" ADD CONSTRAINT dish_stock_check CHECK (stock >= 0);
ALTER TABLE "Order" ADD CONSTRAINT order_total_price_check CHECK ("totalPrice" > 0);
ALTER TABLE "OrderItem" ADD CONSTRAINT order_item_quantity_check CHECK (quantity > 0);
ALTER TABLE "OrderItem" ADD CONSTRAINT order_item_price_check CHECK ("priceAtOrder" > 0);
ALTER TABLE "Review" ADD CONSTRAINT review_rating_check CHECK (rating BETWEEN 1 AND 5);