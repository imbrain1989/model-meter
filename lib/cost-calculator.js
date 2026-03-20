#!/usr/bin/env node

/**
 * 成本计算器
 * 根据模型价格配置计算每次调用的成本
 */

const fs = require('fs');
const path = require('path');

class CostCalculator {
  constructor() {
    this.prices = this.loadModelPrices();
  }

  // 加载模型价格配置
  loadModelPrices() {
    try {
      const pricesPath = path.join(__dirname, '../config/model-prices.json');
      const config = JSON.parse(fs.readFileSync(pricesPath, 'utf8'));
      return config;
    } catch (error) {
      console.error('❌ 加载模型价格配置失败:', error.message);
      return {
        default: 0.002,
        models: {}
      };
    }
  }

  // 计算成本
  calculateCost(model, promptTokens, completionTokens) {
    try {
      const modelConfig = this.prices.models[model] || this.prices.default;
      let price = modelConfig;

      // 检查是否有自定义价格（促销、企业等）
      if (this.prices.customPrices) {
        const entries = Object.entries(this.prices.customPrices);
        for (let i = 0; i < entries.length; i++) {
          const config = entries[i][1];
          if (config.models && config.models.includes(model)) {
            price = modelConfig * config.rate;
          }
        }
      }

      // 计算成本
      const promptCost = (promptTokens / 1000) * price;
      const completionCost = (completionTokens / 1000) * price;
      const totalCost = promptCost + completionCost;

      return {
        promptCost: parseFloat(promptCost.toFixed(8)),
        completionCost: parseFloat(completionCost.toFixed(8)),
        totalCost: parseFloat(totalCost.toFixed(8)),
        pricePerK: price
      };
    } catch (error) {
      console.error('❌ 成本计算失败:', error.message);
      return {
        promptCost: 0,
        completionCost: 0,
        totalCost: 0,
        pricePerK: 0
      };
    }
  }

  // 获取模型价格信息
  getModelPrice(model) {
    return this.prices.models[model] || this.prices.default;
  }

  // 更新模型价格
  updateModelPrice(model, price) {
    try {
      this.prices.models[model] = price;
      const pricesPath = path.join(__dirname, '../config/model-prices.json');
      fs.writeFileSync(pricesPath, JSON.stringify(this.prices, null, 2));
      return true;
    } catch (error) {
      console.error('❌ 更新模型价格失败:', error.message);
      return false;
    }
  }
}

// 导出实例
const calculator = new CostCalculator();

module.exports = calculator;
module.exports.calculateCost = calculator.calculateCost.bind(calculator);
module.exports.getModelPrice = calculator.getModelPrice.bind(calculator);
module.exports.updateModelPrice = calculator.updateModelPrice.bind(calculator);
