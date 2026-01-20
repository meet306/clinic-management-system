import { useState, useEffect } from 'react';
import api from '../../api/axios';
import { Package, AlertTriangle, Plus, Search, Trash2, Edit2, Activity, Pill, Syringe, Box, Layers } from 'lucide-react';
import toast from 'react-hot-toast';

const Inventory = () => {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [filterCategory, setFilterCategory] = useState('');

    // Modal States
    const [showAddModal, setShowAddModal] = useState(false);
    const [showDispenseModal, setShowDispenseModal] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);

    // Form States
    const [formData, setFormData] = useState({
        name: '', category: 'Medicine', batchNumber: '', expiryDate: '', quantity: 0, lowStockThreshold: 10, unit: 'units', notes: ''
    });
    const [dispenseQty, setDispenseQty] = useState(1);

    useEffect(() => {
        fetchInventory();
    }, []);

    const fetchInventory = async () => {
        setLoading(true);
        try {
            const res = await api.get('/inventory');
            setItems(res.data);
        } catch (err) {
            toast.error('Failed to load inventory');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleAddSubmit = async (e) => {
        e.preventDefault();
        try {
            if (selectedItem) {
                await api.put(`/inventory/${selectedItem._id}`, formData);
                toast.success('Item updated');
            } else {
                await api.post('/inventory', formData);
                toast.success('Item added');
            }
            setShowAddModal(false);
            setSelectedItem(null);
            resetForm();
            fetchInventory();
        } catch (err) {
            toast.error('Operation failed');
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this item?')) return;
        try {
            await api.delete(`/inventory/${id}`);
            toast.success('Item deleted');
            fetchInventory();
        } catch (err) {
            toast.error('Delete failed');
        }
    };

    const handleDispenseSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.post(`/inventory/${selectedItem._id}/dispense`, { quantityDecor: dispenseQty });
            toast.success('Dispensed successfully');
            setShowDispenseModal(false);
            setSelectedItem(null);
            setDispenseQty(1);
            fetchInventory();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Dispense failed');
        }
    };

    const openEdit = (item) => {
        setSelectedItem(item);
        setFormData({
            name: item.name || '',
            category: item.category,
            batchNumber: item.batchNumber || '',
            expiryDate: item.expiryDate ? item.expiryDate.split('T')[0] : '',
            quantity: item.quantity,
            lowStockThreshold: item.lowStockThreshold,
            unit: item.unit,
            notes: item.notes || ''
        });
        setShowAddModal(true);
    };

    const openDispense = (item) => {
        setSelectedItem(item);
        setDispenseQty(1);
        setShowDispenseModal(true);
    };

    const resetForm = () => {
        setFormData({ name: '', category: 'Medicine', batchNumber: '', expiryDate: '', quantity: 0, lowStockThreshold: 10, unit: 'units', notes: '' });
    };

    // Derived State
    const filteredItems = items.filter(item => {
        const name = item.name || '';
        const matchesSearch = name.toLowerCase().includes(search.toLowerCase()) ||
            item.batchNumber?.toLowerCase().includes(search.toLowerCase());
        const matchesCategory = filterCategory ? item.category === filterCategory : true;
        return matchesSearch && matchesCategory;
    });

    const lowStockCount = items.filter(i => i.isLowStock).length;
    const expiringCount = items.filter(i => i.isExpiringSoon).length;

    const getCategoryIcon = (cat) => {
        switch (cat) {
            case 'Medicine': return <Pill size={16} />;
            case 'Vaccine': return <Syringe size={16} />;
            case 'Equipment': return <Activity size={16} />;
            default: return <Box size={16} />;
        }
    };

    return (
        <div style={{ padding: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <div>
                    <h1 className="page-title" style={{ marginBottom: '0.5rem' }}>Inventory Management</h1>
                    <p style={{ color: 'var(--text-light)' }}>Track medicines, supplies, and equipment</p>
                </div>
                <button
                    onClick={() => { setSelectedItem(null); resetForm(); setShowAddModal(true); }}
                    className="action-btn"
                >
                    <Plus size={18} /> Add New Item
                </button>
            </div>

            {/* Stats Overview */}
            <div className="stats-grid" style={{ marginBottom: '2rem', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                <div className="stat-card">
                    <div className="stat-info">
                        <h3>Total Items</h3>
                        <p className="stat-value">{items.length}</p>
                    </div>
                    <div className="stat-icon" style={{ background: '#e0f2fe', color: '#0ea5e9' }}><Package size={24} /></div>
                </div>
                <div className="stat-card">
                    <div className="stat-info">
                        <h3>Low Stock Alerts</h3>
                        <p className="stat-value" style={{ color: lowStockCount > 0 ? 'var(--danger)' : 'inherit' }}>{lowStockCount}</p>
                    </div>
                    <div className="stat-icon" style={{ background: '#fee2e2', color: '#ef4444' }}><AlertTriangle size={24} /></div>
                </div>
                <div className="stat-card">
                    <div className="stat-info">
                        <h3>Expiring Soon</h3>
                        <p className="stat-value" style={{ color: expiringCount > 0 ? '#f59e0b' : 'inherit' }}>{expiringCount}</p>
                    </div>
                    <div className="stat-icon" style={{ background: '#fef3c7', color: '#f59e0b' }}><Activity size={24} /></div>
                </div>
            </div>

            {/* Filters */}
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: 1, minWidth: '250px' }}>
                    <input
                        className="search-input"
                        placeholder="Search by name or batch..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        style={{ width: '100%' }}
                    />
                    <Search size={16} style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                </div>
                <select
                    className="form-select"
                    value={filterCategory}
                    onChange={e => setFilterCategory(e.target.value)}
                    style={{ padding: '0.5rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}
                >
                    <option value="">All Categories</option>
                    <option value="Medicine">Medicine</option>
                    <option value="Vaccine">Vaccine</option>
                    <option value="Equipment">Equipment</option>
                    <option value="Consumable">Consumable</option>
                </select>
            </div>

            {/* Inventory Table */}
            <div className="card" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '800px' }}>
                    <thead>
                        <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: 'var(--text-light)', fontSize: '0.85rem' }}>
                            <th style={{ padding: '1rem' }}>Item Name</th>
                            <th style={{ padding: '1rem' }}>Category</th>
                            <th style={{ padding: '1rem' }}>Batch / Expiry</th>
                            <th style={{ padding: '1rem' }}>Stock Status</th>
                            <th style={{ padding: '1rem' }}>Quantity</th>
                            <th style={{ padding: '1rem' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="6" style={{ padding: '2rem', textAlign: 'center' }}>Loading...</td></tr>
                        ) : filteredItems.length === 0 ? (
                            <tr><td colSpan="6" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-light)' }}>No items found</td></tr>
                        ) : (
                            filteredItems.map(item => (
                                <tr key={item._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                    <td style={{ padding: '1rem', fontWeight: 500 }}>{item.name || 'Unknown Item'}</td>
                                    <td style={{ padding: '1rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
                                            {getCategoryIcon(item.category)}
                                            {item.category}
                                        </div>
                                    </td>
                                    <td style={{ padding: '1rem', fontSize: '0.85rem' }}>
                                        <div>{item.batchNumber || '-'}</div>
                                        {item.expiryDate && (
                                            <div style={{ color: item.isExpiringSoon ? 'var(--danger)' : 'var(--text-light)', fontSize: '0.8rem' }}>
                                                Exp: {new Date(item.expiryDate).toLocaleDateString()}
                                            </div>
                                        )}
                                    </td>
                                    <td style={{ padding: '1rem' }}>
                                        {item.isLowStock && <span className="status-chip status-cancelled">Low Stock</span>}
                                        {item.isExpiringSoon && <span className="status-chip status-pending" style={{ marginLeft: '0.5rem' }}>Expiring</span>}
                                        {!item.isLowStock && !item.isExpiringSoon && <span className="status-chip status-paid">In Stock</span>}
                                    </td>
                                    <td style={{ padding: '1rem', fontWeight: 600 }}>
                                        {item.quantity} <span style={{ fontSize: '0.8rem', fontWeight: 400, color: 'var(--text-light)' }}>{item.unit}</span>
                                    </td>
                                    <td style={{ padding: '1rem' }}>
                                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                                            <button
                                                onClick={() => openDispense(item)}
                                                style={{ padding: '0.4rem', borderRadius: '4px', background: '#ecfdf5', color: '#10b981', border: 'none', cursor: 'pointer' }}
                                                title="Dispense / Use"
                                            >
                                                <Layers size={16} />
                                            </button>
                                            <button
                                                onClick={() => openEdit(item)}
                                                className="action-icon-btn edit"
                                                title="Edit"
                                            >
                                                <Edit2 size={16} />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(item._id)}
                                                className="action-icon-btn delete"
                                                title="Delete"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* ADD/EDIT MODAL */}
            {showAddModal && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                    background: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
                }}>
                    <div style={{ background: 'white', padding: '2rem', borderRadius: '12px', width: '90%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto' }}>
                        <h2 style={{ marginBottom: '1.5rem' }}>{selectedItem ? 'Edit Item' : 'Add Inventory Item'}</h2>
                        <form onSubmit={handleAddSubmit}>
                            <div className="form-group">
                                <label className="form-label">Item Name</label>
                                <input className="form-input" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} required />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div className="form-group">
                                    <label className="form-label">Category</label>
                                    <select className="form-input" value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })}>
                                        <option value="Medicine">Medicine</option>
                                        <option value="Vaccine">Vaccine</option>
                                        <option value="Equipment">Equipment</option>
                                        <option value="Consumable">Consumable</option>
                                        <option value="Other">Other</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Unit</label>
                                    <input className="form-input" value={formData.unit} onChange={e => setFormData({ ...formData, unit: e.target.value })} placeholder="e.g. tabs, vials" required />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div className="form-group">
                                    <label className="form-label">Quantity</label>
                                    <input type="number" className="form-input" value={formData.quantity} onChange={e => setFormData({ ...formData, quantity: Number(e.target.value) })} required min="0" />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Low Stock Limit</label>
                                    <input type="number" className="form-input" value={formData.lowStockThreshold} onChange={e => setFormData({ ...formData, lowStockThreshold: Number(e.target.value) })} min="0" />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                <div className="form-group">
                                    <label className="form-label">Batch Number</label>
                                    <input className="form-input" value={formData.batchNumber} onChange={e => setFormData({ ...formData, batchNumber: e.target.value })} />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">Expiry Date</label>
                                    <input type="date" className="form-input" value={formData.expiryDate} onChange={e => setFormData({ ...formData, expiryDate: e.target.value })} />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label">Notes</label>
                                <textarea className="form-input" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} rows="2" />
                            </div>
                            <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                                <button type="button" onClick={() => setShowAddModal(false)} className="btn-secondary">Cancel</button>
                                <button type="submit" className="action-btn">Save Item</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* DISPENSE MODAL */}
            {showDispenseModal && selectedItem && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                    background: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
                }}>
                    <div style={{ background: 'white', padding: '2rem', borderRadius: '12px', width: '90%', maxWidth: '400px' }}>
                        <h2 style={{ marginBottom: '1rem' }}>Dispense Item</h2>
                        <p style={{ marginBottom: '1.5rem', color: 'var(--text-light)' }}>
                            Register usage for <strong>{selectedItem.name || 'Unknown Item'}</strong>.
                            Current Stock: {selectedItem.quantity} {selectedItem.unit}
                        </p>
                        <form onSubmit={handleDispenseSubmit}>
                            <div className="form-group">
                                <label className="form-label">Quantity to Dispense</label>
                                <input
                                    type="number"
                                    className="form-input"
                                    value={dispenseQty}
                                    onChange={e => setDispenseQty(Number(e.target.value))}
                                    min="1"
                                    max={selectedItem.quantity}
                                    required
                                    autoFocus
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                                <button type="button" onClick={() => setShowDispenseModal(false)} className="btn-secondary">Cancel</button>
                                <button type="submit" className="action-btn">Confirm Dispense</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Inventory;
