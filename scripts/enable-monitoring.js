#!/usr/bin/env node

/**
 * 启用大模型流量计监控
 * 该脚本会在OpenClaw中注册token捕获钩子
 */

const fs = require('fs');
const path = require('path');
const { program } = require('commander');

// 默认配置
const DEFAULT_CONFIG = {
  enabled: true,
  verbose: false,
  autoStart: true
};

// 注册模型调用钩子
function registerModelHooks() {
  try {
    // 读取OpenClaw核心配置
    const openclawConfigPath = path.join(__dirname, '../../../../openclaw.json');
    const openclawConfig = JSON.parse(fs.readFileSync(openclawConfigPath, 'utf8'));
    
    // 添加模型调用前后钩子
    if (!openclawConfig.modelHooks) {
      openclawConfig.modelHooks = {};
    }
    
    openclawConfig.modelHooks.preCall = {
      enabled: true,
      script: path.join(__dirname, '../lib/token-counter.js'),
      function: 'preModelCall'
    };
    
    openclawConfig.modelHooks.postCall = {
      enabled: true,
      script: path.join(__dirname, '../lib/token-counter.js'),
      function: 'postModelCall'
    };
    
    openclawConfig.modelHooks.costCalculation = {
      enabled: true,
      script: path.join(__dirname, '../lib/cost-calculator.js'),
      function: 'calculateCost'
    };
    
    // 保存配置
    fs.writeFileSync(openclawConfigPath, JSON.stringify(openclawConfig, null, 2));
    
    console.log('✅ 模型调用钩子注册成功');
    console.log('📊 Token监控已启用');
    console.log('💰 成本计算已激活');
    
  } catch (error) {
    console.error('❌ 注册模型钩子失败:', error.message);
    process.exit(1);
  }
}

// 配置存储系统
function configureStorage() {
  try {
    const storageManager = require(path.join(__dirname, '../lib/storage-manager.js'));
    storageManager.initialize();
    console.log('💾 存储系统配置完成');
  } catch (error) {
    console.error('❌ 存储系统配置失败:', error.message);
    process.exit(1);
  }
}

// 设置告警系统
function setupAlerts() {
  try {
    const alertConfig = JSON.parse(fs.readFileSync(
      path.join(__dirname, '../config/alerts.json'), 'utf8'
    ));
    
    // 验证告警配置
    const requiredFields = ['dailyLimit', 'weeklyLimit', 'monthlyLimit', 'sensitivity'];
    for (const field of requiredFields) {
      if (!(field in alertConfig)) {
        throw new Error(`缺少必需的告警配置字段: ${field}`);
      }
    }
    
    console.log('⚠️ 告警系统已配置');
    console.log(`   - 每日限制: $${alertConfig.dailyLimit}`);
    console.log(`   - 每周限制: $${alertConfig.weeklyLimit}`);
    console.log(`   - 每月限制: $${alertConfig.monthlyLimit}`);
    console.log(`   - 灵敏度: ${alertConfig.sensitivity}`);
    
  } catch (error) {
    console.error('❌ 告警系统配置失败:', error.message);
    process.exit(1);
  }
}

// 主函数
async function enableMonitoring(options) {
  console.log('🚀 开始启用大模型流量计监控...');
  console.log('=' .repeat(50));
  
  try {
    // 注册模型钩子
    registerModelHooks();
    
    // 配置存储
    configureStorage();
    
    // 设置告警
    setupAlerts();
    
    // 创建初始数据文件
    const dataDir = path.join(__dirname, '../data/tokens');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    
    console.log('=' .repeat(50));
    console.log('✅ 大模型流量计监控启用成功！');
    console.log('');
    console.log('📋 接下来可以执行：');
    console.log('   node scripts/report.js --period today    # 查看今日统计');
    console.log('   node scripts/report.js --period week     # 查看本周统计');
    console.log('   node scripts/detect-anomalies.js         # 运行异常检测');
    console.log('');
    
    if (options.verbose) {
      console.log('🔍 详细模式：已启用所有调试信息');
    }
    
  } catch (error) {
    console.error('❌ 启用监控失败:', error.message);
    process.exit(1);
  }
}

// 命令行配置
program
  .name('model-meter-enable')
  .description('启用大模型流量计监控')
  .option('-v, --verbose', '详细输出模式')
  .option('--no-auto-start', '不自动启动监控')
  .action((options) => {
    enableMonitoring(options);
  });

program.parse();