import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_URL } from '../../config';
import './Admin.css';

export default function AdminDashboard() {
  const [orders, setOrders] = useState<any[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem("admin_token");
    if (!token) {
      navigate("/admin");
      return;
    }

    fetchOrders(token);
  }, [navigate]);

  const fetchOrders = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/api/admin/orders`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.status === 401) {
         localStorage.removeItem("admin_token");
         navigate("/admin");
         return;
      }
      const data = await res.json();
      setOrders(data.orders || []);
    } catch (err) {
      console.error(err);
    }
  };

  const updateStatus = async (orderId: string, status: string) => {
    const token = localStorage.getItem("admin_token");
    try {
      const res = await fetch(`${API_URL}/api/admin/orders/${orderId}/status`, {
        method: "PUT",
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        fetchOrders(token!);
      }
    } catch (err) {
      console.error("Failed to update status", err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("admin_token");
    navigate("/admin");
  };

  return (
    <div className="admin-dashboard container">
      <div className="admin-header">
        <h2>Order Management Dashboard</h2>
        <button onClick={handleLogout} className="btn btn-outline">Logout</button>
      </div>

      <div className="orders-table-wrapper">
        <table className="orders-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Total (₹)</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr><td colSpan={6} style={{textAlign: "center"}}>No orders found.</td></tr>
            ) : orders.map(order => (
              <tr key={order._id}>
                <td className="admin-code">{order.razorpay_order_id}</td>
                <td>
                  <strong>{order.shipping.name}</strong><br/>
                  <small>{order.shipping.email}</small>
                </td>
                <td>{order.items.reduce((acc: number, item: any) => acc + item.quantity, 0)} books</td>
                <td>{order.total_price.toLocaleString()}</td>
                <td>
                   <span className={`status-badge status-${order.status.toLowerCase()}`}>
                     {order.status}
                   </span>
                </td>
                <td>
                  <select 
                    value={order.status} 
                    onChange={(e) => updateStatus(order._id, e.target.value)}
                    className="status-select"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Shipped">Shipped</option>
                    <option value="Delivered">Delivered</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
