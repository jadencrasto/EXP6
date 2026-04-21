const express = require('express');
const router  = express.Router();
const Expense = require('../models/Expense');
const auth    = require('../middleware/auth');

router.post('/', auth, async (req, res) => {
  try {
    const exp = new Expense({ ...req.body, userId: req.userId });
    await exp.save();
    res.status(201).json(exp);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/', auth, async (req, res) => {
  try {
    const all = await Expense.find({ userId: req.userId }).sort({ date: -1 });
    res.json(all);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const exp = await Expense.findOne({ _id: req.params.id, userId: req.userId });
    if (!exp) return res.status(404).json({ error: 'Not found' });
    const updated = await Expense.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const exp = await Expense.findOne({ _id: req.params.id, userId: req.userId });
    if (!exp) return res.status(404).json({ error: 'Not found' });
    await Expense.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;