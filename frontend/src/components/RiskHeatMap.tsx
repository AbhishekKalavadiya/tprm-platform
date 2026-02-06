import React from 'react';
import {
    Chart as ChartJS,
    LinearScale,
    PointElement,
    LineElement,
    Tooltip,
    Legend
} from 'chart.js';
import { Scatter } from 'react-chartjs-2';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/card";

// Register ChartJS components locally to ensure they exist
ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Legend);

interface HeatMapPoint {
    x: number;
    y: number;
    vendorName: string;
    assessmentName: string;
    r?: number; // Optional radius if we treat as bubble
}

interface RiskHeatMapProps {
    data: HeatMapPoint[];
}

const RiskHeatMap: React.FC<RiskHeatMapProps> = ({ data }) => {
    // Zones background logic is complex in Chart.js canvas, so we'll stick to simple scatter for now
    // Colors based on Risk Tier (Y-Axis)
    const getPointColor = (context: any) => {
        const value = context.raw;
        if (!value) return '#94a3b8';
        if (value.y >= 3) return '#ef4444'; // High/Critical Impact (Red)
        if (value.y === 2) return '#f59e0b'; // Medium Impact (Amber)
        return '#10b981'; // Low Impact (Green)
    };

    const chartData = {
        datasets: [
            {
                label: 'Vendor Risk Position',
                data: data,
                backgroundColor: getPointColor,
                pointRadius: 8,
                pointHoverRadius: 10
            }
        ]
    };

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
            x: {
                title: {
                    display: true,
                    text: 'Likelihood (Assessment Score)',
                    font: { weight: 'bold' as const }
                },
                min: 0,
                max: 5.5,
                grid: {
                    display: true,
                    color: '#f1f5f9'
                }
            },
            y: {
                title: {
                    display: true,
                    text: 'Impact (Vendor Criticality)',
                    font: { weight: 'bold' as const }
                },
                min: 0,
                max: 5,
                grid: {
                    display: true,
                    color: '#f1f5f9'
                },
                ticks: {
                    stepSize: 1,
                    callback: function (value: any) {
                        if (value === 1) return 'Low';
                        if (value === 2) return 'Medium';
                        if (value === 3) return 'High';
                        if (value === 4) return 'Critical';
                        return '';
                    }
                }
            }
        },
        plugins: {
            tooltip: {
                callbacks: {
                    label: function (context: any) {
                        const point = context.raw as HeatMapPoint;
                        return `${point.vendorName}: ${point.assessmentName}`;
                    },
                    footer: function (context: any) {
                        const point = context.raw[0] as HeatMapPoint; // Array in footer context
                        if (!point) return '';
                        return `Score: ${point.x} | Impact: ${point.y}`;
                    }
                }
            },
            legend: {
                display: false
            },
            annotation: {
                // Future: Annotate quadrants (High Risk Zone etc)
            }
        }
    };

    return (
        <Card className="col-span-2">
            <CardHeader>
                <CardTitle>Portfolio Risk Heat Map</CardTitle>
                <CardDescription>
                    Visualizing vendor risk based on Likelihood (Score) vs Impact (Original Criticality).
                    <span className="inline-block w-3 h-3 bg-red-500 rounded-full ml-2 mr-1"></span> Critical
                    <span className="inline-block w-3 h-3 bg-amber-500 rounded-full ml-2 mr-1"></span> Medium
                    <span className="inline-block w-3 h-3 bg-green-500 rounded-full ml-2 mr-1"></span> Low
                </CardDescription>
            </CardHeader>
            <CardContent className="h-[400px]">
                <Scatter data={chartData} options={options} />
            </CardContent>
        </Card>
    );
};

export default RiskHeatMap;
