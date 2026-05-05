// ===================================================================
// 文件名：returnFactoryController.js
// 作用：处理返厂记录（ReturnFactoryRecord）的业务逻辑
//       关联维修工单，记录寄出、工厂报价、客户确认、寄回的全过程
//       CRUD 操作为管理员权限
// ===================================================================

// 导入 ReturnFactoryRecord、RepairOrder 模型
const { ReturnFactoryRecord, RepairOrder } = require("../models");

// ===================================================================
// 获取指定维修工单的返厂记录
// 对应路由：GET /api/repair-orders/:repairOrderId/return-factory
// ===================================================================
exports.getByRepairOrder = async (req, res) => {
  try {
    const { repairOrderId } = req.params;

    // 检查维修工单是否存在
    const repairOrder = await RepairOrder.findByPk(repairOrderId);
    if (!repairOrder) {
      return res.status(404).json({ message: "维修工单不存在" });
    }

    // 查询返厂记录（一个维修工单最多有一条）
    const record = await ReturnFactoryRecord.findOne({
      where: { repair_order_id: repairOrderId },
    });

    res.json({
      return_factory_record: record || null,
    });
  } catch (error) {
    console.error("获取返厂记录失败:", error);
    res.status(500).json({ message: "获取返厂记录失败" });
  }
};

// ===================================================================
// 创建或更新返厂记录（仅管理员）
// 如果已存在则更新，不存在则创建
// 请求体：{ tracking_out, factory_quote, customer_confirmed, tracking_back, received_at, note }
// 对应路由：POST /api/admin/repair-orders/:repairOrderId/return-factory
// ===================================================================
exports.upsert = async (req, res) => {
  try {
    const { repairOrderId } = req.params;
    const {
      tracking_out,
      factory_quote,
      customer_confirmed,
      tracking_back,
      received_at,
      note,
    } = req.body;

    // 检查维修工单是否存在
    const repairOrder = await RepairOrder.findByPk(repairOrderId);
    if (!repairOrder) {
      return res.status(404).json({ message: "维修工单不存在" });
    }

    // 查找是否已有返厂记录
    const existingRecord = await ReturnFactoryRecord.findOne({
      where: { repair_order_id: repairOrderId },
    });

    if (existingRecord) {
      // 更新已有记录
      const updateData = {};
      if (tracking_out !== undefined) updateData.tracking_out = tracking_out;
      if (factory_quote !== undefined) updateData.factory_quote = factory_quote;
      if (customer_confirmed !== undefined)
        updateData.customer_confirmed = customer_confirmed;
      if (tracking_back !== undefined) updateData.tracking_back = tracking_back;
      if (received_at !== undefined) updateData.received_at = received_at;
      if (note !== undefined) updateData.note = note;

      await existingRecord.update(updateData);

      res.json({
        message: "返厂记录更新成功",
        return_factory_record: await ReturnFactoryRecord.findByPk(
          existingRecord.id,
        ),
      });
    } else {
      // 创建新记录
      const newRecord = await ReturnFactoryRecord.create({
        repair_order_id: parseInt(repairOrderId),
        tracking_out: tracking_out || null,
        factory_quote: factory_quote || null,
        customer_confirmed: customer_confirmed || false,
        tracking_back: tracking_back || null,
        received_at: received_at || null,
        note: note || null,
      });

      res.status(201).json({
        message: "返厂记录创建成功",
        return_factory_record: newRecord,
      });
    }
  } catch (error) {
    console.error("操作返厂记录失败:", error);
    res.status(500).json({ message: "操作返厂记录失败" });
  }
};

// ===================================================================
// 删除返厂记录（仅管理员）
// 对应路由：DELETE /api/admin/repair-orders/:repairOrderId/return-factory
// ===================================================================
exports.remove = async (req, res) => {
  try {
    const { repairOrderId } = req.params;

    const record = await ReturnFactoryRecord.findOne({
      where: { repair_order_id: repairOrderId },
    });

    if (!record) {
      return res.status(404).json({ message: "返厂记录不存在" });
    }

    await record.destroy();

    res.json({ message: "返厂记录已删除" });
  } catch (error) {
    console.error("删除返厂记录失败:", error);
    res.status(500).json({ message: "删除返厂记录失败" });
  }
};
