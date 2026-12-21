## Draft · Local AMM replay

Anchor client, virtual reserves, successful swap logging disabled. Each port starts from the same pool.
Rootbit v3.5 candidate (ac9dcdf), default build. Crust [PR #112](https://github.com/Solizardking/Crust/pull/112) (f99701b), compiled from source. LiteSVM 0.13.1.

### Anchor → pinocchio

**Passed** · 100 swaps matched, including the full pool after every trade.

994 and 995 accepted. 996 rejected. Initialization, repeat initialization, zero input and zero output matched.

| Local replay | Original | Candidate |
| --- | ---: | ---: |
| Program bytes | 100008 | 18120 |
| Mean CU per swap | 1617.50 | 319.00 |

<details><summary>Build hashes (SHA-256)</summary>

- Original `d1915ddf8da4ecf6f66fb76537e84799469dac9ccee6139eaf0f4f7a85197eac`
- Candidate `839f3206d98f3c8a02a92f2cce7760a4fc656528aee55ee5d80fe18a406fa8eb`

</details>


### Anchor → rattle

**Passed** · 100 swaps matched, including the full pool after every trade.

994 and 995 accepted. 996 rejected. Initialization, repeat initialization, zero input and zero output matched.

| Local replay | Original | Candidate |
| --- | ---: | ---: |
| Program bytes | 100008 | 6904 |
| Mean CU per swap | 1617.50 | 202.50 |

<details><summary>Build hashes (SHA-256)</summary>

- Original `d1915ddf8da4ecf6f66fb76537e84799469dac9ccee6139eaf0f4f7a85197eac`
- Candidate `a9c70c3d7cd6a5db223ca3cbb9ca2eeaa387a72ca694c6f35c875b52aa663652`

</details>


### Anchor → rootbit

**Passed** · 100 swaps matched, including the full pool after every trade.

994 and 995 accepted. 996 rejected. Initialization, repeat initialization, zero input and zero output matched.

| Local replay | Original | Candidate |
| --- | ---: | ---: |
| Program bytes | 100008 | 2392 |
| Mean CU per swap | 1617.50 | 121.00 |

<details><summary>Build hashes (SHA-256)</summary>

- Original `d1915ddf8da4ecf6f66fb76537e84799469dac9ccee6139eaf0f4f7a85197eac`
- Candidate `d031f1c1a87e5b41a365336b13504605223bce8bf974c7f686e95996278da88c`

</details>


### Anchor → crust

**Passed** · 100 swaps matched, including the full pool after every trade.

994 and 995 accepted. 996 rejected. Initialization, repeat initialization, zero input and zero output matched.

| Local replay | Original | Candidate |
| --- | ---: | ---: |
| Program bytes | 100008 | 3160 |
| Mean CU per swap | 1617.50 | 109.50 |

<details><summary>Build hashes (SHA-256)</summary>

- Original `d1915ddf8da4ecf6f66fb76537e84799469dac9ccee6139eaf0f4f7a85197eac`
- Candidate `6ce56fe1ad3f5771582eb540aa8e7c1b80e4b84ca9744852a8aa74f60ef66fe2`

</details>

