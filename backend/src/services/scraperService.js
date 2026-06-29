const cheerio = require("cheerio");
const axios = require("axios");

function cleanHtmlToMathText($, element) {
  if (!element || element.length === 0) return "";
  const clone = element.clone();
  
  // Remove MathJax rendered elements to avoid duplicate text
  clone.find('.MathJax_Preview, .MathJax, .MathJax_Display, .MathJax_SVG, .MathJax_SVG_Display, mjx-container, .mjx-chtml').remove();
  
  // 1. Replace block equations (MathJax display)
  clone.find('script[type="math/tex; mode=display"]').each((_, elem) => {
    $(elem).replaceWith(`\n$$\n${$(elem).html().trim()}\n$$\n`);
  });
  
  // 2. Replace inline equations (MathJax inline)
  clone.find('script[type="math/tex"]').each((_, elem) => {
    $(elem).replaceWith(`$$$${$(elem).html().trim()}$$$`);
  });
  
  // 3. Replace simple inline math (Codeforces server-rendered tex-span)
  clone.find('.tex-span').each((_, elem) => {
    const text = $(elem).text().trim();
    if (!text.includes('$$$')) {
      $(elem).replaceWith(`$$$${text}$$$`);
    } else {
      $(elem).replaceWith($(elem).html());
    }
  });

  // 4. Handle block elements and spacing
  clone.find('p').each((_, elem) => {
    $(elem).prepend('\n').append('\n');
  });
  
  clone.find('br').replaceWith('\n');
  
  clone.find('li').each((_, elem) => {
    $(elem).prepend('\n- ');
  });
  
  // Get text
  let text = clone.text();
  
  // Clean up excessive newlines
  text = text.replace(/\n{3,}/g, '\n\n');
  return text.trim();
}

async function scrapeCodeforcesProblem(contestId, index) {
  const url = `https://codeforces.com/problemset/problem/${contestId}/${index}`;
  try {
    let html = "";
    try {
      const { data } = await axios.get(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
        timeout: 10000,
      });
      html = data;
    } catch (err) {
      console.warn(`Axios scraping failed for problem ${contestId}${index}: ${err.message}. Trying Playwright fallback...`);
      const { chromium } = require("playwright");
      let browser;
      try {
        browser = await chromium.launch({
          headless: true,
          args: ["--no-sandbox", "--disable-setuid-sandbox"],
        });
        const context = await browser.newContext({
          userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        });
        const page = await context.newPage();
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
        html = await page.content();
      } catch (pwErr) {
        console.error("Playwright fallback also failed:", pwErr.message);
        throw new Error(`Scraping failed: ${err.message} (Playwright: ${pwErr.message})`);
      } finally {
        if (browser) await browser.close();
      }
    }

    const $ = cheerio.load(html);
    const statementContainer = $(".problem-statement");
    if (statementContainer.length === 0) {
      throw new Error(`Problem ${contestId}${index} not found on Codeforces.`);
    }

    const titleText = statementContainer.find(".header .title").text().trim();

    const mainStatementClone = statementContainer.clone();
    mainStatementClone.find(".header").remove();
    mainStatementClone.find(".input-specification").remove();
    mainStatementClone.find(".output-specification").remove();
    mainStatementClone.find(".sample-tests").remove();
    mainStatementClone.find(".note").remove();

    const statement = cleanHtmlToMathText($, mainStatementClone);

    const inputSpecClone = statementContainer.find(".input-specification").clone();
    inputSpecClone.find(".section-title").remove();
    const inputSpecification = cleanHtmlToMathText($, inputSpecClone);

    const outputSpecClone = statementContainer.find(".output-specification").clone();
    outputSpecClone.find(".section-title").remove();
    const outputSpecification = cleanHtmlToMathText($, outputSpecClone);


    const sampleTests = [];
    const sampleTestDiv = statementContainer.find(".sample-tests .sample-test");
    const inputs = sampleTestDiv.find(".input pre");
    const outputs = sampleTestDiv.find(".output pre");

    inputs.each((idx, elem) => {
      let inputVal = "";
      const lines = $(elem).find(".test-example-line");
      if (lines.length > 0) {
        const lineTexts = [];
        lines.each((_, line) => {
          lineTexts.push($(line).text());
        });
        inputVal = lineTexts.join("\n").trim();
      } else {
        const clone = $(elem).clone();
        clone.find("br").replaceWith("\n");
        inputVal = clone.text().trim();
      }

      const outputElem = outputs.eq(idx);
      let outputVal = "";
      const outLines = outputElem.find(".test-example-line");
      if (outLines.length > 0) {
        const outLineTexts = [];
        outLines.each((_, line) => {
          outLineTexts.push($(line).text());
        });
        outputVal = outLineTexts.join("\n").trim();
      } else {
        const clone = outputElem.clone();
        clone.find("br").replaceWith("\n");
        outputVal = clone.text().trim();
      }

      sampleTests.push({
        input: inputVal,
        output: outputVal,
      });
    });

    return {
      title: titleText,
      statement,
      inputSpecification,
      outputSpecification,
      sampleTests,
      url,
    };
  } catch (err) {
    console.error(`Error scraping problem ${contestId}${index}:`, err.message);
    throw err;
  }
}

module.exports = {
  scrapeCodeforcesProblem,
};
