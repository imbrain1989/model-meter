#!/usr/bin/env node

/**
 * 设置大模型流量计告警配置
 */

const fs = require('fs');
const path = require('path');
const { program } = require('commander');

// 告警配置管理器
class AlertConfigManager {
  constructor() {
    this.configPath = path.join(__dirname, '../config/alerts.json');
    this.config = JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
  }

  // 设置每日限制
  setDailyLimit(limit) {
    this.config.dailyLimit = parseFloat(limit);
    console.log(`✅ 每日成本限制已设置为: $${limit}`);
  }

  // 设置每周限制
  setWeeklyLimit(limit) {
    this.config.weeklyLimit = parseFloat(limit);
    console.log(`✅ 每周成本限制已设置为: $${limit}`);
  }

  // 设置每月限制
  setMonthlyLimit(limit) {
    this.config.monthlyLimit = parseFloat(limit);
    console.log(`✅ 每月成本限制已设置为: $${limit}`);
  }

  // 设置灵敏度
  setSensitivity(sensitivity) {
    const validSensitivities = ['low', 'medium', 'high'];
    if (!validSensitivities.includes(sensitivity)) {
      throw new Error(`无效的灵敏度: ${sensitivity}，必须是 low/medium/high`);
    }
    this.config.sensitivity = sensitivity;
    console.log(`✅ 告警灵敏度已设置为: ${sensitivity}`);
  }

  // 设置单次调用成本阈值
  setCostPerRequestThreshold(threshold) {
    this.config.alertThresholds.costPerRequest = parseFloat(threshold);
    console.log(`✅ 单次调用成本阈值已设置为: $${threshold}`);
  }

  // 设置Token效率阈值
  setTokenEfficiencyThreshold(threshold) {
    this.config.alertThresholds.tokenEfficiency = parseFloat(threshold);
    console.log(`✅ Token效率阈值已设置为: ${threshold}`);
  }

  // 设置使用量激增阈值
  setUsageSpikeThreshold(threshold) {
    this.config.alertThresholds.usageSpike = parseFloat(threshold);
    console.log(`✅ 使用量激增阈值已设置为: ${threshold}`);
  }

  // 设置成本方差阈值
  setCostVarianceThreshold(threshold) {
    this.config.alertThresholds.costVariance = parseFloat(threshold);
    console.log(`✅ 成本方差阈值已设置为: ${threshold}`);
  }

  // 设置通知渠道
  setNotificationChannels(channels) {
    this.config.notificationChannels = channels;
    console.log(`✅ 通知渠道已设置为: ${channels.join(', ')}`);
  }

  // 启用/禁用飞书通知
  setFeishuNotification(enabled, userId = null) {
    if (userId) {
      this.config.notificationConfig.feishu.userId = userId;
    }
    this.config.notificationConfig.feishu.enabled = enabled;
    console.log(`✅ 飞书通知已${enabled ? '启用' : '禁用'}`);
    if (userId) {
      console.log(`   目标用户: ${userId}`);
    }
  }

  // 保存配置
  save() {
    fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2));
    console.log('💾 告警配置已保存');
  }

  // 显示当前配置
  displayCurrentConfig() {
    console.log('📋 当前告警配置:');
    console.log('=' .repeat(50));
    console.log(`🎯 成本限制:`);
    console.log(`   每日限制: $${this.config.dailyLimit}`);
    console.log(`   每周限制: $${this.config.weeklyLimit}`);
    console.log(`   每月限制: $${this.config.monthlyLimit}`);
    console.log('');
    console.log(`🔧 告警阈值:`);
    console.log(`   灵敏度: ${this.config.sensitivity}`);
    console.log(`   单次调用成本: $${this.config.alertThresholds.costPerRequest}`);
    console.log(`   Token效率: ${this.config.alertThresholds.tokenEfficiency}`);
    console.log(`   使用量激增: ${this.config.alertThresholds.usageSpike}`);
    console.log(`   成本方差: ${this.config.alertThresholds.costVariance}`);
    console.log('');
    console.log(`📱 通知配置:`);
    console.log(`   渠道: ${this.config.notificationChannels.join(', ')}`);
    console.log(`   飞书通知: ${this.config.notificationConfig.feishu.enabled ? '启用' : '禁用'}`);
    console.log(`   目标用户: ${this.config.notificationConfig.feishu.userId}`);
    console.log('');
    console.log(`🚨 告警级别:`);
    Object.entries(this.config.alertLevels).forEach(([level, config]) => {
      console.log(`   ${level}: 阈值 ${config.threshold} (颜色: ${config.color})`);
    });
  }
}

// 主函数
function setAlert(options) {
  try {
    const configManager = new AlertConfigManager();

    console.log('⚙️  配置大模型流量计告警...');
    console.log('=' .repeat(50));

    let hasChanges = false;

    // 设置各种配置选项
    if (options.dailyLimit) {
      configManager.setDailyLimit(options.dailyLimit);
      hasChanges = true;
    }

    if (options.weeklyLimit) {
      configManager.setWeeklyLimit(options.weeklyLimit);
      hasChanges = true;
    }

    if (options.monthlyLimit) {
      configManager.setMonthlyLimit(options.monthlyLimit);
      hasChanges = true;
    }

    if (options.sensitivity) {
      configManager.setSensitivity(options.sensitivity);
      hasChanges = true;
    }

    if (options.costPerRequest) {
      configManager.setCostPerRequestThreshold(options.costPerRequest);
      hasChanges = true;
    }

    if (options.tokenEfficiency) {
      configManager.setTokenEfficiencyThreshold(options.tokenEfficiency);
      hasChanges = true;
    }

    if (options.usageSpike) {
      configManager.setUsageSpikeThreshold(options.usageSpike);
      hasChanges = true;
    }

    if (options.costVariance) {
      configManager.setCostVarianceThreshold(options.costVariance);
      hasChanges = true;
    }

    if (options.channels) {
      configManager.setNotificationChannels(options.channels.split(','));
      hasChanges = true;
    }

    if (options.feishuEnable !== undefined) {
      configManager.setFeishuNotification(options.feishuEnable, options.userId);
      hasChanges = true;
    }

    // 显示当前配置
    if (options.show) {
      configManager.displayCurrentConfig();
      return;
    }

    // 保存配置
    if (hasChanges) {
      configManager.save();
      console.log('=' .repeat(50));
      console.log('✅ 告警配置更新成功！');
    } else {
      console.log('ℹ️  没有配置变更，显示当前配置:');
      configManager.displayCurrentConfig();
    }

  } catch (error) {
    console.error('❌ 配置告警失败:', error.message);
    process.exit(1);
  }
}

// 命令行配置
program
  .name('model-meter-set-alert')
  .description('设置大模型流量计告警配置')
  .option('--daily-limit <limit>', '设置每日成本限制(美元)')
  .option('--weekly-limit <limit>', '设置每周成本限制(美元)')
  .option('--monthly-limit <limit>', '设置每月成本限制(美元)')
  .option('--sensitivity <level>', '设置告警灵敏度(low/medium/high)')
  .option('--cost-per-request <threshold>', '设置单次调用成本阈值')
  .option('--token-efficiency <threshold>', '设置Token效率阈值')
  .option('--usage-spike <threshold>', '设置使用量激增阈值')
  .option('--cost-variance <threshold>', '设置成本方差阈值')
  .option('--channels <list>', '设置通知渠道(逗号分隔)')
  .option('--feishu-enable', '启用飞书通知')
  .option('--feishu-disable', '禁用飞书通知')
  .option('--user-id <id>', '设置飞书通知目标用户ID')
  .option('--show', '显示当前配置')
  .action((options) => {
    setAlert(options);
  });

program.parse();