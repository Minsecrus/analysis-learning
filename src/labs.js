(() => {
  // Both series in the product example have dyadic terms.
  function fraction(top, bottom) {
    while (bottom > 1 && top % 2 === 0) {
      top /= 2;
      bottom /= 2;
    }
    return bottom === 1 ? String(top) : top + '/' + bottom;
  }

  const experiments = {
    '1.2': { title: '收窄误差带', control: '允许误差 ε', min: 4, max: 30, start: 10 },
    '14.6': { title: '数一数方阵里的乘积', control: '截取项数 n', min: 2, max: 6, start: 2 },
    '15.2': { title: '固定一点，再让另一点移动', control: '指数 n', min: 2, max: 14, start: 3 }
  };

  window.ExtraLab = {
    name: 'ExtraLab',
    props: ['section'],
    data() {
      return { value: experiments[this.section].start };
    },
    computed: {
      lab() { return experiments[this.section]; },
      readout() {
        return this.section === '1.2' ? (this.value / 100).toFixed(2) : String(this.value);
      },
      band() {
        // Exact integer tests preserve equality at the open boundary.
        const last = Math.floor(100 / this.value);
        return {
          last,
          touching: last * this.value === 100,
          height: 2 * this.value,
          split: 41 + (last - 2.5) * 12.25,
          dots: Array.from({length: 25}, (_, index) => {
            const n = index + 3;
            return {
              n, x: 41 + index * 12.25, y: 82 + (n % 2 ? 200 : -200) / n,
              inside: n * this.value > 100
            };
          })
        };
      },
      product() {
        const n = this.value;
        const denominator = 2 ** (2 * n - 2);
        const side = 216 / n;
        let full = 0, included = 0;
        const cells = [];
        for (let i = 1; i <= n; i++) {
          for (let j = 1; j <= n; j++) {
            const divisor = 2 ** (i + j - 2);
            const inTriangle = i + j <= n + 1;
            full += denominator / divisor;
            if (inTriangle) included += denominator / divisor;
            cells.push({
              i, j, divisor, inTriangle,
              x: 29 + (j - 0.5) * side,
              y: 29 + (i - 0.5) * side
            });
          }
        }
        return {
          cells, side,
          sum: fraction(full, denominator),
          triangle: fraction(included, denominator),
          gap: fraction(full - included, denominator),
          omitted: n * (n - 1) / 2
        };
      },
      power() {
        const n = this.value;
        // More samples near x=1 keep the steep part smooth.
        const path = Array.from({length: 151}, (_, i) => {
          const x = 1 - (1 - i / 150) ** 2;
          return (i === 0 ? 'M' : 'L') + (34 + x * 294).toFixed(2) + ' ' + (154 - (x ** n) * 134).toFixed(2);
        }).join(' ');
        return {
          path,
          fixedY: 154 - 134 / 2 ** n,
          fixedValue: fraction(1, 2 ** n),
          movingX: 34 + 294 * (2 ** (-1 / n)),
          movingLabel: (2 ** (-1 / n)).toFixed(4)
        };
      }
    },
    template: `
      <section class="extra-lab" :aria-label="lab.title">
        <div class="el-display" v-if="section === '1.2'">
          <svg viewBox="0 0 360 182" role="img" class="el-plot"
               :aria-label="'从第 3 项画到第 27 项。误差小于 ' + readout + ' 的点从第 ' + (band.last+1) + ' 项开始。'">
            <rect x="31" :y="82-band.height" width="311" :height="band.height*2" fill="#e3e3e3"/>
            <path d="M31 22H342M31 142H342" class="el-grid"/>
            <path d="M31 12V156H342 M31 82H342" class="el-axis"/>
            <path :d="'M31 '+(82-band.height)+'H342 M31 '+(82+band.height)+'H342'" class="el-limit"/>
            <path :d="'M'+band.split+' 16V156'" class="el-guide"/>
            <text :x="band.split" y="12" :text-anchor="band.split>268?'end':'start'" class="el-included">第 {{band.last+1}} 项起</text>
            <g text-anchor="end">
              <text x="25" y="26">2.3</text>
              <text x="25" y="86">2</text>
              <text x="25" y="146">1.7</text>
            </g>
            <text v-for="n in [3, 9, 15, 21, 27]" :key="n" :x="41+(n-3)*12.25" y="173" text-anchor="middle">{{n}}</text>
            <text x="348" y="159" font-style="italic">n</text>
            <circle v-for="pt in band.dots" :key="pt.n" :cx="pt.x" :cy="pt.y" r="3.3"
                    :fill="pt.inside ? 'var(--primary)' : '#fff'" stroke="var(--primary)" stroke-width="1.3"/>
          </svg>
          <div class="el-legend">
            <span><i></i>带内</span>
            <span><i class="el-open"></i>带外或边界</span>
          </div>
        </div>

        <div v-else-if="section === '14.6'" class="el-matrix">
          <svg viewBox="0 0 252 252" role="img"
               :aria-label="value + ' 行乘 ' + value + ' 列。灰底实线格为前 ' + value + ' 条对角线，另有 ' + product.omitted + ' 项在右下角。'">
            <g text-anchor="middle">
              <text x="13" y="18" font-style="italic">i ∖ j</text>
              <g v-for="t in value" :key="t">
                <text :x="29 + (t-0.5)*product.side" y="19">{{ t }}</text>
                <text x="13" :y="33 + (t-0.5)*product.side">{{ t }}</text>
              </g>
              <g v-for="cell in product.cells" :key="cell.i+'-'+cell.j" :transform="'translate('+cell.x+' '+cell.y+')'">
                <rect :x="2-product.side/2" :y="2-product.side/2"
                      :width="product.side-4" :height="product.side-4" rx="1"
                      :fill="cell.inTriangle ? '#ddd' : '#fff'" stroke="#888"
                      :stroke-dasharray="cell.inTriangle ? null : '3 3'"/>
                <g :class="cell.inTriangle ? 'el-included' : 'el-excluded'" :transform="'scale('+Math.min(1.4,product.side/36)+')'">
                  <text v-if="cell.divisor===1" y="4">1</text>
                  <g v-else>
                    <text y="-3">1</text>
                    <path :d="'M-'+(String(cell.divisor).length*3.3+1)+' 0H'+(String(cell.divisor).length*3.3+1)" stroke="currentColor"/>
                    <text y="11">{{cell.divisor}}</text>
                  </g>
                </g>
              </g>
            </g>
          </svg>
          <div class="el-totals" aria-live="polite">
            <span class="el-dim">第 <var>i</var> 行、第 <var>j</var> 列放乘积 <var>a</var><sub>i</sub><var>b</var><sub>j</sub>。</span>
            <div><span>整个方阵</span><b>{{product.sum}}</b></div>
            <div><span><i></i>前 {{value}} 条对角线</span><b class="el-included">{{product.triangle}}</b></div>
            <div><span><i class="el-remainder"></i>余下 {{product.omitted}} 项</span><b class="el-excluded">{{product.gap}}</b></div>
          </div>
        </div>

        <div v-else class="el-display">
          <svg viewBox="0 0 360 182" role="img" class="el-plot"
               :aria-label="'幂函数在半开区间上的图像。指数为 ' + value + '，实心圆的高度为 ' + power.fixedValue + '，方框标出的误差始终为二分之一。'">
            <rect x="34" y="20" width="147" height="134" fill="#eee"/>
            <path d="M34 20H196 M328 25V154 M181 20V154" class="el-grid"/>
            <path d="M34 13V154H338" class="el-axis"/>
            <path :d="'M34 87H'+power.movingX+'V154'" class="el-guide"/>
            <path :d="power.path" fill="none" stroke="var(--primary)" stroke-width="2.4"/>
            <circle cx="328" cy="20" r="4.2" stroke="var(--primary)" stroke-width="1.8" fill="var(--soft)"/>
            <circle cx="181" :cy="power.fixedY" r="4.7" fill="var(--primary)" stroke="#fff" stroke-width="1.2"/>
            <rect :x="power.movingX-4.2" y="82.8" width="8.4" height="8.4" fill="#fff" stroke="var(--primary)" stroke-width="2"/>
            <text x="25" y="24" text-anchor="end">1</text>
            <text x="25" y="91" text-anchor="end">½</text>
            <text x="31" y="171" text-anchor="middle">0</text>
            <text x="181" y="171" text-anchor="middle">½</text>
            <text x="328" y="171" text-anchor="middle">1</text>
            <text x="345" y="158" font-style="italic">x</text>
            <text x="209" y="24" class="el-excluded">右端点不取</text>
            <path d="M277 20H316" class="el-axis"/>
          </svg>
          <div class="el-compare" aria-live="polite">
            <span><i></i>固定 <var>x</var> = ½ <b>误差 {{power.fixedValue}}</b></span>
            <span><i class="el-square"></i>移动 <var>x</var><sub>n</sub> ≈ {{power.movingLabel}} <b>误差 ½</b></span>
          </div>
        </div>

        <div class="el-controls">
          <span>{{ lab.control }} = <b>{{readout}}</b></span>
          <div class="el-adjust" @keydown.left.stop @keydown.right.stop>
            <button type="button" :aria-label="'减小'+lab.control" @click="value--" :disabled="value<=lab.min">−</button>
            <input v-model.number="value" type="range" :min="lab.min" :max="lab.max" step="1"
                   :aria-label="lab.control" :aria-valuetext="readout">
            <button type="button" :aria-label="'增大'+lab.control" @click="value++" :disabled="value>=lab.max">+</button>
          </div>
        </div>

        <div class="el-conclusion" v-if="section==='1.2'" aria-live="polite">
          第 {{band.last}} 项的误差 1/{{band.last}}{{band.touching ? ' 恰好等于' : ' 大于'}} {{readout}}。从<strong>第 {{band.last+1}} 项</strong>起，误差 1/<var>n</var> 就始终小于 {{readout}}。
        </div>
        <div class="el-conclusion" v-else-if="section==='14.6'">
          实线格满足 <var>i</var> + <var>j</var> ≤ {{value+1}}。试着增大 <var>n</var>，看看虚线格的个数与格内各项的总和怎样变化。
        </div>
        <div class="el-conclusion" v-else>
          在 [0, ½] 上，<var>x</var><sup>n</sup> 与零的最大误差出现在实心圆处。放宽到 [0, 1) 后，每次都能选 <var>x</var><sub>n</sub> = 2<sup>−1/<var>n</var></sup>，使该点的误差始终为 ½。
        </div>
      </section>
    `
  };
})();
