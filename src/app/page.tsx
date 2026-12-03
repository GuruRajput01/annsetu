"use client";

import { useState } from "react";

const categories = ["All", "Starters", "Main Course", "Drinks", "Desserts"];

const foods = [
  { id: 1, name: "Paneer Tikka", category: "Starters", price: 249, emoji: "🍢", image:"/images/paneer-tikka.jpg", desc: "Smoky grilled paneer with Indian spices" },
  { id: 2, name: "Crispy Spring Rolls", category: "Starters", price: 199, emoji: "🥟",image:"/images/crispy-springrolls.jpg", desc: "Golden crispy rolls with fresh vegetables" },
  { id: 3, name: "Royal Butter Chicken", category: "Main Course", price: 399, emoji: "🍛",image:"/images/butter-chicken.jpg", desc: "Creamy tomato gravy with rich spices" },
  { id: 4, name: "Hyderabadi Biryani", category: "Main Course", price: 349, emoji: "🍚",image:"/images/hyderabadi-biriyani.jpg", desc: "Aromatic basmati rice with special masala" },
  { id: 5, name: "Chocolate Shake", category: "Drinks", price: 149, emoji: "🥤",image:"/images/chocolate-shake.jpg", desc: "Rich and creamy chocolate delight" },
  { id: 6, name: "Fresh Lime Soda", category: "Drinks", price: 99, emoji: "🍹",image:"/images/fresh-limesoda.jpg", desc: "Refreshing sweet and salty lime soda" },
  { id: 7, name: "Chocolate Brownie", category: "Desserts", price: 179, emoji: "🍫",image:"/images/chocolate-brownie.jpg", desc: "Warm brownie with chocolate richness" },
  { id: 8, name: "Gulab Jamun", category: "Desserts", price: 129, emoji: "🍮", image:"/images/gulab-jamun.jpg", desc: "Traditional Indian sweet" },
  { id: 9, name: "Veg Hakka Noodles", category: "Main Course", price: 229, emoji: "🍜", image: "/images/veg-hakka-noodles.jpg", desc: "Stir-fried noodles with fresh vegetables" },
  { id: 10, name: "Masala Dosa", category: "Main Course", price: 179, emoji: "🥞", image: "/images/masala-dosa.jpg", desc: "Crispy dosa filled with spiced potato masala" },
  { id: 11, name: "Mango Shake", category: "Drinks", price: 139, emoji: "🥭", image: "/images/mango-shake.jpg", desc: "Refreshing creamy mango shake" },
  { id: 12, name:"Rasogulla", category:"Desserts", price:180, emoji:"🍮", image: "/images/rasogulla.jpg", desc: "Traditional Indian sweet" },
  { id: 13, name:"Royal Rasmalai", category:"Desserts", price:250, emoji:"🍮", image: "/images/rasmalai.jpg", desc: "traditional Indian sweet"},
  { id: 14, name:"Cold Coffee", category:"Drinksq", price: 199, emoji: "🥤", image: "/images/cold-coffee.jpg", desc: "Refreshing cold coffee"},
];

export default function Home() {
  const [category, setCategory] = useState("All");
  const [cart, setCart] = useState<{ [key: number]: number }>({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const filtered = category === "All"
    ? foods
    : foods.filter((food) => food.category === category);

  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const total = foods.reduce((sum, food) => sum + food.price * (cart[food.id] || 0), 0);

  function updateCart(id: number, amount: number) {
    setCart((old) => ({
      ...old,
      [id]: Math.max(0, (old[id] || 0) + amount),
    }));
  }
            const [customerName, setCustomerName] = useState("");
            const [mobile, setMobile] = useState("");
            const [payment, setPayment] = useState("UPI");
           
            const [orderPlaced, setOrderPlaced] = useState(false);
            const [orderId, setOrderId] = useState("");
            const [orderTotal, setOrderTotal] = useState(0);
  return (
    <main className="min-h-screen bg-[#f8f6f1] text-[#20251e]">
      <header className="bg-[#10251b] text-white px-6 py-5 border-b border-[#c9a45c]/30">
  <div className="max-w-6xl mx-auto flex flex-wrap justify-between items-center gap-4">
    <div className="flex items-center gap-3">
      <div className="h-12 w-12 rounded-full border-2 border-[#d6b56d] flex items-center justify-center text-[#d6b56d] text-2xl">
        ✦
      </div>
      <div>
        <p className="text-[#d6b56d] text-[10px] tracking-[4px]">
          SMART DINING PLATFORM
        </p>
        <h1 className="text-3xl font-bold tracking-[3px]">
          ANN<span className="text-[#d6b56d]">SETU</span>
        </h1>
        <p className="text-gray-300 text-xs tracking-wide">
          Food. Technology. Connection.
        </p>
      </div>
    </div>

    <div className="border border-[#d6b56d] rounded-full px-5 py-2 text-sm">
      🛒 Cart ({count})
    </div>
  </div>
</header>

      <section className="bg-[#17251d] text-white px-6 py-20">
        <div className="max-w-6xl mx-auto">
          <p className="text-[#d6b66c] tracking-[5px] text-xs mb-5">FINE DINING • EST. 2026</p>
          <h2 className="text-4xl md:text-6xl font-semibold max-w-2xl leading-tight">
            Taste the art of <span className="text-[#d6b66c] italic">fine dining.</span>
          </h2>
          <p className="text-gray-300 mt-5 max-w-lg leading-7">
            Exceptional flavours, handcrafted with passion. Discover our signature menu.
          </p>
          <p className="mt-8 text-sm text-[#d6b66c]">✦ FRESH INGREDIENTS &nbsp; ✦ SIGNATURE RECIPES</p>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-12">
        <div className="mb-8">
          <p className="text-[#a17c35] text-xs tracking-[4px]">OUR SELECTION</p>
          <h2 className="text-3xl font-semibold mt-2">Explore Our Menu</h2>
          <p className="text-gray-500 mt-2">Discover something delicious today.</p>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-5">
          {categories.map((item) => (
            <button key={item} onClick={() => setCategory(item)}
              className={`px-6 py-3 rounded-full whitespace-nowrap text-sm transition ${
                category === item
                  ? "bg-[#17251d] text-white"
                  : "bg-white border border-gray-200 hover:border-[#b18a43]"
              }`}>
              {item}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filtered.map((food) => (
            <article key={food.id} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100">
              <div className="h-44 bg-[#eee9dd] flex items-center justify-center text-7xl">
                <img
  src={food.image}
  alt={food.name}
  className="w-full h-40 object-cover rounded-xl"
/>
              </div>
              <div className="p-5">
                <p className="text-xs text-[#a17c35] tracking-wider">{food.category}</p>
                <h3 className="text-lg font-semibold mt-2">{food.name}</h3>
                <p className="text-sm text-gray-500 mt-2 min-h-10">{food.desc}</p>
                <div className="flex justify-between items-center mt-5">
                  <span className="font-bold text-lg">₹{food.price}</span>
                  {cart[food.id] ? (
                    <div className="flex items-center gap-3 bg-[#17251d] text-white rounded-full px-3 py-2">
                      <button onClick={() => updateCart(food.id, -1)}>−</button>
                      <span>{cart[food.id]}</span>
                      <button onClick={() => updateCart(food.id, 1)}>+</button>
                    </div>
                  ) : (
                    <button onClick={() => updateCart(food.id, 1)}
                      className="border border-[#a17c35] text-[#8c682b] rounded-full px-5 py-2 text-sm hover:bg-[#17251d] hover:text-white">
                      + Add
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="mt-12 bg-[#17251d] text-white rounded-2xl p-6 flex flex-wrap gap-4 justify-between items-center">
          <div>
            <p className="text-[#d6b66c] text-xs tracking-widest">YOUR ORDER</p>
            <p className="text-xl font-semibold mt-2">{count} items · ₹{total}</p>
          </div>
          <button disabled={!count}
            onClick={() => setCheckoutOpen(true)}
            className="bg-[#d6b66c] text-[#17251d] px-7 py-3 rounded-full font-semibold disabled:opacity-40">
            Place Order →
          </button>
        </div>
      </section>
{checkoutOpen && (
  <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
    <div className="bg-[#f8f6f1] rounded-3xl p-7 w-full max-w-md shadow-2xl">

      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-[#17251d]">
          Checkout
        </h2>
        <button
          onClick={() => setCheckoutOpen(false)}
          className="text-2xl text-gray-500"
        >
          ×
        </button>
      </div>

      <p className="text-sm text-gray-500 mb-5">
        Complete your details to place your order.
      </p>

      <label className="text-sm font-semibold">Customer Name</label>
      <input
        value={customerName}
        onChange={(e) => setCustomerName(e.target.value)}
        placeholder="Enter your name"
        className="w-full p-3 rounded-xl border border-gray-300 mt-2 mb-4 bg-white"
      />

      <label className="text-sm font-semibold">Mobile Number</label>
      <input
        type="tel"
        value={mobile}
        onChange={(e) => setMobile(e.target.value)}
        placeholder="Enter mobile number"
        className="w-full p-3 rounded-xl border border-gray-300 mt-2 mb-4 bg-white"
      />

      <label className="text-sm font-semibold">Payment Method</label>
      <select
        value={payment}
        onChange={(e) => setPayment(e.target.value)}
        className="w-full p-3 rounded-xl border border-gray-300 mt-2 mb-5 bg-white"
      >
        <option value="UPI">UPI</option>
        <option value="Cash">Cash</option>
      </select>

      <div className="bg-[#17251d] text-white p-4 rounded-xl mb-5 flex justify-between">
        <span>Total Amount</span>
        <span className="font-bold">₹{total}</span>
      </div>

   <button
  onClick={() => {
    if (!customerName.trim() || !mobile.trim()) {
      alert("Please enter your name and mobile number");
      return;
    }

    if (!/^[0-9]{10}$/.test(mobile)) {
      alert("Please enter a valid 10 digit mobile number");
      return;
    }

    setOrderId("ANN-" + Date.now().toString().slice(-6));
    setOrderTotal(total);
    setOrderPlaced(true);
    setCheckoutOpen(false);
    setCart({});
    setCustomerName("");
    setMobile("");
  }}
  className="w-full bg-[#d6b66c] text-[#17251d] py-3 rounded-full font-bold hover:bg-[#c5a052]"
>
  Confirm Order →
</button>

    </div>
  </div>
)}
{orderPlaced && (
  <div className="fixed inset-0 z-[60] bg-[#07150e]/90 backdrop-blur-md flex items-center justify-center p-4">
    <div className="bg-[#f8f6f1] w-full max-w-md rounded-3xl p-8 text-center shadow-2xl">

      <div className="w-24 h-24 rounded-full bg-[#17251d] border-4 border-[#d6b66c] flex items-center justify-center mx-auto mb-6">
        <span className="text-5xl text-[#d6b66c]">✓</span>
      </div>

      <p className="text-xs tracking-[5px] text-[#a17c35] font-bold">
        ANNSETU
      </p>

      <h2 className="text-3xl font-bold text-[#17251d] mt-3">
        Order Confirmed!
      </h2>

      <p className="text-gray-500 mt-3">
        Thank you for choosing ANNSETU.
        Your delicious journey begins!
      </p>

      <div className="bg-[#17251d] text-white rounded-2xl p-5 mt-7 text-left">
        <p className="text-[#d6b66c] text-xs tracking-widest">
          ORDER DETAILS
        </p>
        <p className="mt-4 text-sm text-gray-300">Order ID</p>
        <p className="font-bold text-lg">{orderId}</p>

        <div className="flex justify-between mt-5">
          <span className="text-gray-300">Total Paid</span>
          <span className="text-[#d6b66c] font-bold">
            ₹{orderTotal}
          </span>
        </div>

        <div className="flex justify-between mt-3">
          <span className="text-gray-300">Payment</span>
          <span>{payment}</span>
        </div>
      </div>

      <button
        onClick={() => setOrderPlaced(false)}
        className="w-full bg-[#d6b66c] text-[#17251d] rounded-full py-4 font-bold mt-7"
      >
        Continue Shopping →
      </button>

    </div>
  </div>
)}
      <footer className="bg-[#17251d] text-center text-gray-300 p-8">
        <p className="text-[#d6b66c] font-semibold tracking-widest">MAISON D&apos;OR</p>
        <p className="text-xs mt-3">Crafted with passion. Served with love.</p>
      </footer>
    </main>
  );
}