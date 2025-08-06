const functions = require("firebase-functions");
const puppeteer = require("puppeteer-core");
const chromium = require("@sparticuz/chromium");

exports.generateChartImage = functions
    .region("us-central1")
    .runWith({
        timeoutSeconds: 60,
        memory: "1GB",
    })
    .https.onRequest(async (req, res) => {
        const { project, heuristic, showManyPlayers, journey } = req.query;

        const url = `https://heuristic-v4.vercel.app/dash2?project=${project}&heuristic=${heuristic}&showManyPlayers=${showManyPlayers}&journey=${journey}`;

        try {
            const browser = await puppeteer.launch({
                args: chromium.args,
                executablePath: await chromium.executablePath(),
                headless: chromium.headless,
            });

            const page = await browser.newPage();
            await page.goto(url, { waitUntil: "networkidle0" });
            //wait 1 second to ensure the chart is fully rendered
            // await page.waitForTimeout(1000);
            await page.waitForSelector("#heuristic-chart svg");

            const svgHTML = await page.$eval("#heuristic-chart svg", (svg) => {
                const clone = svg.cloneNode(true);
                // const bbox = svg.getBBox();

                const width = svg.getAttribute("width");
                const height = svg.getAttribute("height");

                // Obter o atributo width e height originais do SVG

                // console.log({ bbox });

                clone.setAttribute("width", width * 3);
                clone.setAttribute("height", height * 3);
                clone.setAttribute("viewBox", `0 0 ${width} ${height}`);
                clone.removeAttribute("style");

                return clone.outerHTML;
            });

            const imagePage = await browser.newPage();
            await imagePage.setViewport({
                width: 3000, // margem de segurança, vai cortar depois
                height: 2000,
                deviceScaleFactor: 1,
            });

            await imagePage.setContent(
                `<html><body style="margin:0;padding:0;background:transparent;display:flex;align-items:flex-start;">${svgHTML}</body></html>`,
                { waitUntil: "load" }
            );

            const svgHandle = await imagePage.$("svg");
            const pngBuffer = await svgHandle.screenshot({
                type: "png",
                omitBackground: true,
            });

            await browser.close();

            res.set("Content-Type", "image/png").status(200).send(pngBuffer);
        } catch (error) {
            console.error(error);
            res.status(500).send("Erro ao gerar imagem: " + error.message);
        }
    });
