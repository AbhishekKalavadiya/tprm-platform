const connectorRegistry = require('../src/modules/monitoring/services/connectorRegistry');
const mongoose = require('mongoose');
require('dotenv').config();
const { getMasterConnection } = require('../config/masterDb');

const check = async () => {
    try {
        console.log('--- CHECKING REGISTRY ---');
        // connection needed for SystemConfig lookup
        await getMasterConnection();

        await connectorRegistry.initialize();

        const connectors = connectorRegistry.getAllConnectors();
        console.log('Active Connectors:', connectors);

        const scraper = connectorRegistry.getConnector('html-scraper');
        console.log('HTML Scraper exists:', !!scraper);

        const news = connectorRegistry.getConnector('news-monitor');
        console.log('News Monitor exists:', !!news);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

check();
