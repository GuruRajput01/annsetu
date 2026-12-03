"use client";

import { useState } from "react";

const stats = [
  { title: "Total Orders", value: "248", icon: "🛍️", change: "+12.5%" },
  { title: "Today's Revenue", value: "₹24,850", icon: "💰", change: "+18.2%" },
  { title: "Pending Orders", value: "08", icon: "⏳", change: "Needs attention" },
  { title: "Menu Items", value: "36", icon: "🍽️", change: "Active items" },
];

const initialOrders = [
  { id: "#AN1024", customer: "Rahul Sharma", item: "Paneer Tikka, Butter Naan", amount: 540, status: "New" },
  { id: "#AN1023", customer: "Priya Singh", item: "Veg Biryani, Raita", amount: 320, status: "Preparing" },
  { id: "#AN1022", customer: "Aman Verma", item: "Masala Dosa, Coffee", amount: 250, status: "Ready" },
  { id: "#AN1021", customer: "Neha Gupta", item: "Dal Makhani, Roti", amount: 410, status: "Completed" },
];

export default function AdminDashboard() {
  const [orders, setOrders] = useState(initialOrders);
  const [activeTab, setActiveTab] = useState("Overview");
  const [showAddFood, setShowAddFood] = useState(false);

const [foodItems, setFoodItems] = useState([
  { id: 1, name: "Paneer Butter Masala", price: 249, category: "Main Course", description: "Delicious paneer curry" },
  { id: 2, name: "Veg Biryani", price: 199, category: "Rice", description: "Spicy veg biryani" },
  { id: 3, name: "Chocolate Brownie", price: 149, category: "Dessert", description: "Chocolate brownie" },
]);

const [foodName, setFoodName] = useState("");
const [foodPrice, setFoodPrice] = useState("");
const [foodCategory, setFoodCategory] = useState("Main Course");
const [foodDescription, setFoodDescription] = useState("");
  function updateStatus(id: string, status: string) {
    setOrders(old => old.map(order =>
      order.id === id ? { ...order, status } : order
    ));
  }

  const menu = ["Overview", "Orders", "Menu", "Tables", "Payments", "Settings"];

  return (
    <main className="min-h-screen bg-[#f5f4ef] text-[#17251d] md:flex">

      <aside className="bg-[#10251b] text-white p-6 md:w-64 md:min-h-screen">
        <h1 className="text-2xl font-bold tracking-[3px]">
          ANN<span className="text-[#d6b66c]">SETU</span>
        </h1>
        <p className="text-xs text-gray-400 mt-2">RESTAURANT ADMIN</p>

        <nav className="mt-10 space-y-2">
          {menu.map(item => (
            <button
              key={item}
              onClick={() => setActiveTab(item)}
              className={`w-full text-left px-4 py-3 rounded-xl ${
                activeTab === item
                  ? "bg-[#d6b66c] text-[#17251d] font-bold"
                  : "text-gray-300 hover:bg-white/10"
              }`}
            >
              {item}
            </button>
          ))}
        </nav>

        <p className="text-xs text-gray-500 mt-12">
          Food. Technology. Connection.
        </p>
      </aside>

      <section className="flex-1 p-5 md:p-9">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-9">
          <div>
            <p className="text-sm text-gray-500">Welcome back, Admin</p>
            <h2 className="text-3xl font-bold mt-1">{activeTab}</h2>
          </div>
          <div className="bg-white rounded-xl px-4 py-3 shadow-sm">
            <p className="text-sm font-semibold">My Restaurant</p>
            <p className="text-xs text-gray-500">Owner Dashboard</p>
          </div>
        </div>

        {activeTab === "Overview" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {stats.map(stat => (
                <div key={stat.title} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                  <div className="flex justify-between">
                    <p className="text-sm text-gray-500">{stat.title}</p>
                    <span className="text-2xl">{stat.icon}</span>
                  </div>
                  <h3 className="text-3xl font-bold mt-5">{stat.value}</h3>
                  <p className="text-xs text-[#9a762f] mt-2">{stat.change}</p>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl p-6 mt-8 shadow-sm">
              <h3 className="text-xl font-bold">Recent Orders</h3>
              <p className="text-sm text-gray-500 mt-1">Latest restaurant activity</p>
              <div className="overflow-x-auto mt-5">
                <table className="w-full text-sm text-left">
                  <thead className="text-gray-500 border-b">
                    <tr>
                      <th className="py-3">Order ID</th>
                      <th>Customer</th>
                      <th>Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.slice(0, 4).map(order => (
                      <tr key={order.id} className="border-b border-gray-100">
                        <td className="py-4 font-semibold">{order.id}</td>
                        <td>{order.customer}</td>
                        <td>₹{order.amount}</td>
                        <td>{order.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {activeTab === "Orders" && (
          <div className="space-y-4">
            {orders.map(order => (
              <div key={order.id} className="bg-white rounded-2xl p-5 shadow-sm">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="font-bold">{order.id} · {order.customer}</h3>
                    <p className="text-sm text-gray-500 mt-2">{order.item}</p>
                    <p className="font-bold mt-3">₹{order.amount}</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className="text-sm font-semibold">{order.status}</span>
                    <select
                      value={order.status}
                      onChange={e => updateStatus(order.id, e.target.value)}
                      className="border rounded-lg p-2 text-sm"
                    >
                      <option>New</option>
                      <option>Preparing</option>
                      <option>Ready</option>
                      <option>Completed</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === "Settings" && (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

    <div className="bg-white rounded-2xl p-6 shadow-sm">
      <h3 className="text-xl font-bold mb-5">🏪 Restaurant Profile</h3>

      <label className="text-sm text-gray-500">Restaurant Name</label>
      <input
        type="text"
        defaultValue="ANNSETU Restaurant"
        className="w-full border rounded-xl p-3 mt-2 mb-4"
      />

      <label className="text-sm text-gray-500">Mobile Number</label>
      <input
        type="tel"
        placeholder="Enter mobile number"
        className="w-full border rounded-xl p-3 mt-2 mb-4"
      />

      <label className="text-sm text-gray-500">Restaurant Address</label>
      <textarea
        placeholder="Enter restaurant address"
        className="w-full border rounded-xl p-3 mt-2"
      />
    </div>

    <div className="bg-white rounded-2xl p-6 shadow-sm">
      <h3 className="text-xl font-bold mb-5">⚙️ Restaurant Preferences</h3>

      <label className="text-sm text-gray-500">GST Number</label>
      <input
        type="text"
        placeholder="Enter GST number"
        className="w-full border rounded-xl p-3 mt-2 mb-4"
      />

      <label className="text-sm text-gray-500">GST Percentage</label>
      <select className="w-full border rounded-xl p-3 mt-2 mb-4">
        <option>5%</option>
        <option>12%</option>
        <option>18%</option>
      </select>

      <label className="text-sm text-gray-500">Currency</label>
      <select className="w-full border rounded-xl p-3 mt-2">
        <option>Indian Rupee (₹)</option>
      </select>
    </div>

    <div className="bg-white rounded-2xl p-6 shadow-sm lg:col-span-2">
      <h3 className="text-xl font-bold mb-4">💳 Payment Settings</h3>
      <div className="flex flex-wrap gap-3">
        <span className="bg-green-50 text-green-700 px-4 py-3 rounded-xl">Cash</span>
        <span className="bg-blue-50 text-blue-700 px-4 py-3 rounded-xl">UPI</span>
        <span className="bg-purple-50 text-purple-700 px-4 py-3 rounded-xl">Razorpay</span>
      </div>
      <p className="text-xs text-gray-400 mt-4">
        Payment gateway configuration will be connected in a later step.
      </p>
    </div>

  </div>
)}
{activeTab === "Menu" && (
  <div className="space-y-6">

    <div className="flex flex-wrap justify-between items-center gap-3">
      <div>
        <h2 className="text-2xl font-bold">Menu Management</h2>
        <p className="text-gray-500 text-sm">Manage your restaurant food items</p>
      </div>
      <button
      onClick={() => setShowAddFood(true)}
        className="bg-[#10251b] text-white px-5 py-3 rounded-xl font-semibold"
      >
        + Add New Food
      </button>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="bg-white p-5 rounded-2xl shadow-sm">
        <p className="text-gray-500 text-sm">Total Items</p>
        <h3 className="text-3xl font-bold mt-2">36</h3>
      </div>
      <div className="bg-white p-5 rounded-2xl shadow-sm">
        <p className="text-gray-500 text-sm">Available Items</p>
        <h3 className="text-3xl font-bold mt-2 text-green-600">30</h3>
      </div>
      <div className="bg-white p-5 rounded-2xl shadow-sm">
        <p className="text-gray-500 text-sm">Out of Stock</p>
        <h3 className="text-3xl font-bold mt-2 text-red-500">6</h3>
      </div>
    </div>

    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
  <div className="p-5 border-b">
    <h3 className="font-bold text-lg">Food Items</h3>
  </div>

  {foodItems.map(food => (
    <div key={food.id} className="border-b p-5 flex flex-wrap justify-between items-center gap-3">
      <div>
        <h4 className="font-bold">{food.name}</h4>
        <p className="text-sm text-gray-500 mt-1">
          {food.category} · {food.description}
        </p>
      </div>

      <div className="flex items-center gap-4">
        <span className="font-bold">₹{food.price}</span>
        <button
          onClick={() => setFoodItems(old => old.filter(item => item.id !== food.id))}
          className="text-red-500 font-semibold"
        >
          Delete
        </button>
      </div>
    </div>
  ))}
</div>
       

  </div>
)}
     {showAddFood && (
  <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
    <div className="bg-white rounded-2xl p-6 w-full max-w-lg">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">Add New Food</h2>
        <button
          onClick={() => setShowAddFood(false)}
          className="text-2xl text-gray-500"
        >
          ×
        </button>
      </div>

      <div className="space-y-4">
        <input
          value={foodName}
          onChange={e => setFoodName(e.target.value)}
          placeholder="Food Name"
          className="w-full border rounded-xl p-3"
        />

        <input
          type="number"
          value={foodPrice}
          onChange={e => setFoodPrice(e.target.value)}
          placeholder="Price (₹)"
          className="w-full border rounded-xl p-3"
        />

        <select
          value={foodCategory}
          onChange={e => setFoodCategory(e.target.value)}
          className="w-full border rounded-xl p-3"
        >
          <option>Main Course</option>
          <option>Starters</option>
          <option>Rice</option>
          <option>Beverages</option>
          <option>Dessert</option>
        </select>

        <textarea
          value={foodDescription}
          onChange={e => setFoodDescription(e.target.value)}
          placeholder="Food Description"
          className="w-full border rounded-xl p-3"
        />

        <button
          onClick={() => {
            if (!foodName.trim() || !foodPrice || Number(foodPrice) <= 0) {
              alert("Please enter a valid food name and price");
              return;
            }

            setFoodItems(old => [
              ...old,
              {
                id: Date.now(),
                name: foodName.trim(),
                price: Number(foodPrice),
                category: foodCategory,
                description: foodDescription
              }
            ]);

            setFoodName("");
            setFoodPrice("");
            setFoodCategory("Main Course");
            setFoodDescription("");
            setShowAddFood(false);
          }}
          className="w-full bg-[#10251b] text-white p-3 rounded-xl font-bold"
        >
          Add Food Item
        </button>
      </div>
    </div>
  </div>
)}
      </section>
    </main>
  );
}