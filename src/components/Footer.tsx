import React from 'react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="mt-16 border-t border-[#E9E9EB] bg-[#F7F7F7]">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div>
          <p className="font-['Plus_Jakarta_Sans'] text-lg font-extrabold tracking-tight text-[#282C3F]">
            Swiggy <span className="text-[#FC8019]">SmartMatch</span>
          </p>
          <p className="mt-1 text-xs text-[#686B78]">
            Good food. Better splits. Finding your food squad should be as easy as ordering your favourite food.
          </p>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#3D4152]">
          <Link to="/dashboard" className="hover:text-[#FC8019]">Dashboard</Link>
          <Link to="/drops" className="hover:text-[#FC8019]">Food Drops</Link>
          <Link to="/alternatives" className="hover:text-[#FC8019]">Smart Alternatives</Link>
          <Link to="/checkout" className="hover:text-[#FC8019]">Cart &amp; Checkout</Link>
          <Link to="/account" className="hover:text-[#FC8019]">Student Profile</Link>
        </nav>
      </div>
    </footer>
  );
};
