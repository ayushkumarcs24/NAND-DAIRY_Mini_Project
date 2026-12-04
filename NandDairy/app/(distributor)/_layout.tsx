import React, { createContext, useContext, useState } from 'react';
import Shell from '../../components/Shell';
import { Orders, Recycle, Store } from '../../components/icons';

// The cart lives here so it is kept while moving between Shop and My orders
const CartContext = createContext<[Record<number, number>, React.Dispatch<React.SetStateAction<Record<number, number>>>]>(null as any);
export const useCart = () => useContext(CartContext);

export default function DistributorLayout() {
  const cart = useState<Record<number, number>>({});
  return (
    <CartContext.Provider value={cart}>
      <Shell role="Distributor" items={[
        { href: '/(distributor)', label: 'Shop', icon: Store },
        { href: '/(distributor)/orders', label: 'My orders', icon: Orders },
        { href: '/(distributor)/returns', label: 'Waste', icon: Recycle },
      ]} />
    </CartContext.Provider>
  );
}
